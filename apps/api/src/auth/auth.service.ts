import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { SupabaseService } from "../database/supabase.service";
import type { AuthenticatedUser } from "../common/auth.decorators";
import type {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  UpdateProfileDto,
} from "./auth.dto";

@Injectable()
export class AuthService {
  constructor(private readonly supabase: SupabaseService) {}

  async register(dto: RegisterDto) {
    // SECURITY: Customer registration ALWAYS assigns CUSTOMER role server-side.
    // Never accept a role from the request body.
    const authClient = this.supabase.getAuthClient();
    const { data, error } = await authClient.auth.signUp({
      email: dto.email.trim().toLowerCase(),
      password: dto.password,
      options: {
        data: {
          full_name: dto.fullName.trim(),
        },
      },
    });
    if (error) {
      if (/already/i.test(error.message)) {
        throw new ConflictException("An account with this email already exists.");
      }
      throw new BadRequestException(error.message);
    }

    if (data.user) {
      const db = this.supabase.getServiceClient();
      await db.from("profiles").upsert(
        {
          id: data.user.id,
          email: data.user.email ?? dto.email.trim().toLowerCase(),
          full_name: dto.fullName.trim(),
          auth_provider: "email",
          email_verified_at: data.user.email_confirmed_at ?? null,
          last_sign_in_at: data.user.last_sign_in_at ?? new Date().toISOString(),
          role: "CUSTOMER",
          account_status: "ACTIVE",
        },
        { onConflict: "id" }
      );
      await db.from("user_preferences").upsert({ user_id: data.user.id }, { onConflict: "user_id" });
    }

    return {
      user: data.user,
      session: data.session,
      emailVerificationRequired: !data.session,
    };
  }

  async login(dto: LoginDto) {
    const authClient = this.supabase.getAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email: dto.email.trim().toLowerCase(),
      password: dto.password,
    });
    if (error || !data.session || !data.user) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    const db = this.supabase.getServiceClient();
    const { data: profile } = await db
      .from("profiles")
      .select("id,email,full_name,phone,avatar_path,city,bio,gamer_tag,membership_tier,role,account_status")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profile || profile.account_status !== "ACTIVE") {
      throw new UnauthorizedException("This account is inactive or suspended.");
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      profile,
    };
  }

  async refresh(dto: RefreshTokenDto) {
    const authClient = this.supabase.getAuthClient();
    const { data, error } = await authClient.auth.refreshSession({
      refresh_token: dto.refreshToken,
    });
    if (error || !data.session) {
      throw new UnauthorizedException("Unable to refresh session.");
    }
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
    };
  }

  async logout(accessToken: string) {
    const scoped = this.supabase.createUserScopedClient(accessToken);
    await scoped.auth.signOut();
    return { success: true };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const authClient = this.supabase.getAuthClient();
    const { error } = await authClient.auth.resetPasswordForEmail(
      dto.email.trim().toLowerCase(),
      dto.redirectTo ? { redirectTo: dto.redirectTo } : undefined
    );
    if (error) {
      throw new BadRequestException(error.message);
    }
    return {
      success: true,
      message: "If an account exists for that email, a reset link has been sent.",
    };
  }

  async syncProfileFromAuth(user: AuthenticatedUser) {
    const authClient = this.supabase.getAuthClient();
    const { data, error } = await authClient.auth.getUser(user.accessToken);
    if (error || !data?.user) {
      throw new UnauthorizedException("Invalid or expired Supabase session.");
    }

    const authUser = data.user;
    const meta = authUser.user_metadata ?? {};
    const appMeta = authUser.app_metadata ?? {};
    const email = (authUser.email ?? user.email ?? "").trim();
    const provider = String(appMeta.provider || "email").slice(0, 40);
    const fullName = String(
      meta.full_name ||
        meta.name ||
        [meta.given_name, meta.family_name].filter(Boolean).join(" ") ||
        email.split("@")[0] ||
        "Gamer"
    )
      .trim()
      .slice(0, 120);
    const avatarUrl = String(meta.avatar_url || meta.picture || "").trim().slice(0, 512) || null;
    const googleId =
      provider === "google"
        ? String(meta.provider_id || meta.sub || "").trim().slice(0, 128) || null
        : null;

    const db = this.supabase.getServiceClient();
    const { data: existing } = await db
      .from("profiles")
      .select("id,full_name,avatar_path,phone")
      .eq("id", authUser.id)
      .maybeSingle();

    const payload: Record<string, unknown> = {
      id: authUser.id,
      email,
      auth_provider: provider,
      google_id: googleId,
      email_verified_at: authUser.email_confirmed_at ?? null,
      last_sign_in_at: authUser.last_sign_in_at ?? new Date().toISOString(),
    };
    if (!existing) {
      payload.full_name = fullName;
      payload.avatar_path = avatarUrl;
      payload.phone = authUser.phone || null;
      payload.role = "CUSTOMER";
      payload.account_status = "ACTIVE";
    } else {
      if (!existing.full_name || existing.full_name === "Gamer") payload.full_name = fullName;
      if (!existing.avatar_path && avatarUrl) payload.avatar_path = avatarUrl;
      if (!existing.phone && authUser.phone) payload.phone = authUser.phone;
    }

    const { data: profile, error: upsertError } = await db
      .from("profiles")
      .upsert(payload, { onConflict: "id" })
      .select(
        "id,email,full_name,phone,avatar_path,city,bio,gamer_tag,membership_tier,auth_provider,google_id,email_verified_at,last_sign_in_at,role,account_status,created_at,updated_at"
      )
      .single();
    if (upsertError) throw new BadRequestException(upsertError.message);

    await db
      .from("user_preferences")
      .upsert({ user_id: authUser.id }, { onConflict: "user_id" });

    return { profile, synced: true };
  }

  async me(user: AuthenticatedUser) {
    const db = this.supabase.getServiceClient();
    const { data: profile } = await db
      .from("profiles")
      .select(
        "id,email,full_name,phone,avatar_path,city,bio,gamer_tag,membership_tier,auth_provider,google_id,email_verified_at,last_sign_in_at,role,account_status,created_at,updated_at"
      )
      .eq("id", user.id)
      .maybeSingle();

    return {
      profile,
      permissions: user.permissions,
      organizationIds: user.organizationIds,
    };
  }

  async updateProfile(user: AuthenticatedUser, dto: UpdateProfileDto) {
    const db = this.supabase.getServiceClient();
    const updates: Record<string, unknown> = {};
    if (dto.fullName !== undefined) updates.full_name = dto.fullName.trim();
    if (dto.phone !== undefined) updates.phone = dto.phone.trim();
    if (dto.city !== undefined) updates.city = dto.city.trim();
    if (dto.bio !== undefined) updates.bio = dto.bio.trim();
    if (dto.gamerTag !== undefined) updates.gamer_tag = dto.gamerTag.trim();
    if (dto.avatarPath !== undefined) updates.avatar_path = dto.avatarPath.trim();

    if (Object.keys(updates).length === 0) {
      return this.me(user);
    }

    const { data, error } = await db
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select(
        "id,email,full_name,phone,avatar_path,city,bio,gamer_tag,membership_tier,role,account_status,created_at,updated_at"
      )
      .single();

    if (error) throw new BadRequestException(error.message);
    return { profile: data };
  }
}

