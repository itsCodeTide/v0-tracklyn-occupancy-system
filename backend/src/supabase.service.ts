import { Injectable, ServiceUnavailableException, UnauthorizedException, ForbiddenException } from "@nestjs/common";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

@Injectable()
export class SupabaseService {
  private readonly admin: SupabaseClient;
  private readonly auth: SupabaseClient;

  constructor() {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !publicKey || !secret) throw new ServiceUnavailableException("Supabase server configuration is missing.");
    const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
    this.auth = createClient(url, publicKey, options);
    this.admin = createClient(url, secret, options);
  }

  get db() { return this.admin; }

  async authenticate(authorization?: string): Promise<User> {
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new UnauthorizedException("A Supabase access token is required.");
    const { data, error } = await this.auth.auth.getUser(token);
    if (error || !data.user) throw new UnauthorizedException("The Supabase session is invalid or expired.");
    const { data: profile, error: profileError } = await this.admin.from("profiles").select("account_status").eq("id", data.user.id).maybeSingle();
    if (profileError) throw new ServiceUnavailableException("Could not verify the account status.");
    if (profile?.account_status !== "ACTIVE") throw new ForbiddenException("This account is not active.");
    return data.user;
  }

  async requireSuperAdmin(authorization?: string): Promise<User> {
    const user = await this.authenticate(authorization);
    const { data: profile, error } = await this.admin.from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
    if (error) throw new ServiceUnavailableException("Could not verify the admin role.");
    if (profile?.role !== "SUPER_ADMIN" || profile.account_status !== "ACTIVE") throw new ForbiddenException("An active super admin account is required.");
    return user;
  }
}
