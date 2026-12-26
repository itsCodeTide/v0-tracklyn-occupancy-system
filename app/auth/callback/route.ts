import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { safeLocalPath } from "@/lib/auth-redirect";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  let next = safeLocalPath(request.nextUrl.searchParams.get("next"));

  if (!code) return NextResponse.redirect(new URL("/login?error=oauth_callback", request.url));
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/login?error=oauth_callback", request.url));
    if (next === "/dashboard" || next === "/gamingzone") {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase.from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
        if (profile?.role === "SUPER_ADMIN" && profile.account_status === "ACTIVE") next = "/admin";
      }
    }
    return NextResponse.redirect(new URL(next, request.url));
  } catch {
    return NextResponse.redirect(new URL("/login?error=oauth_callback", request.url));
  }
}
