import { Controller, Get, Headers } from "@nestjs/common";
import { SupabaseService } from "./supabase.service";

@Controller("auth")
export class AuthController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get("me")
  async me(@Headers("authorization") authorization?: string) {
    const user = await this.supabase.authenticate(authorization);
    const { data, error } = await this.supabase.db.from("profiles").select("id,email,full_name,phone,avatar_path,city,bio,role,account_status,created_at,updated_at").eq("id", user.id).single();
    if (error) throw error;
    return { user, profile: data };
  }
}
