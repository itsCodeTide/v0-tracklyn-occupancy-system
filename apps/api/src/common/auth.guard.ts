import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  type AppRole,
  ROLE_DEFAULT_PERMISSIONS,
  type PermissionKey,
} from "@tracklyn/shared";
import { SupabaseService } from "../database/supabase.service";
import { IS_PUBLIC_KEY, type AuthenticatedUser } from "./auth.decorators";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly supabase: SupabaseService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers?.authorization;
    const token = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException("Authentication bearer token is required.");
    }

    const authClient = this.supabase.getAuthClient();
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data?.user) {
      if (isPublic) return true;
      throw new UnauthorizedException("Your session token is invalid or expired.");
    }

    const db = this.supabase.getServiceClient();
    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("id,email,full_name,role,account_status")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profileError || !profile) {
      if (isPublic) return true;
      throw new UnauthorizedException("User profile was not found.");
    }

    if (profile.account_status !== "ACTIVE") {
      throw new ForbiddenException("Your account is suspended or inactive.");
    }

    const { data: memberships } = await db
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", profile.id)
      .eq("status", "ACTIVE");

    const role = (profile.role || "CUSTOMER") as AppRole;
    const permissions: PermissionKey[] = ROLE_DEFAULT_PERMISSIONS[role] ?? [];

    const user: AuthenticatedUser = {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name || "",
      role,
      accountStatus: profile.account_status,
      organizationIds: (memberships ?? []).map((m) => String(m.organization_id)),
      permissions,
      accessToken: token,
    };

    request.user = user;
    return true;
  }
}

