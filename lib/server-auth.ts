import { createClient } from "@supabase/supabase-js";
import { isAdminRateLimited } from "@/lib/redis";

export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("Supabase server configuration is missing.");
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function getBearerToken(request: Request) {
  return request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? null;
}

export async function getAuthenticatedUser(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = getBearerToken(request);
  if (!url || !key || !token) return null;

  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;

  // Account suspension must be enforced by server routes too; a client-side
  // sign-out alone can be bypassed by calling APIs with an existing token.
  const profileClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: profile, error: profileError } = await profileClient
    .from("profiles")
    .select("account_status")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError || !profile || profile.account_status !== "ACTIVE") return null;
  return data.user;
}

export async function getAdminContext(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const token = getBearerToken(request);
  if (!url || !key) return { error: "Supabase server configuration is missing.", status: 503 as const };
  if (!token) return { error: "Sign in is required.", status: 401 as const };

  const authClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return { error: "Your session is invalid or expired.", status: 401 as const };

  const userClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: profile, error: profileError } = await userClient
    .from("profiles")
    .select("role,account_status")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) return { error: "Admin profile permissions could not be verified. Apply the database migration first.", status: 503 as const };
  if (!profile || profile.role !== "SUPER_ADMIN" || profile.account_status !== "ACTIVE") {
    return { error: "You do not have permission to use the admin console.", status: 403 as const };
  }
  try {
    if (await isAdminRateLimited(authData.user.id)) {
      return { error: "Admin request limit reached. Try again shortly.", status: 429 as const };
    }
  } catch {
    return { error: "Admin rate limit service is unavailable.", status: 503 as const };
  }
  if (!secret) return { error: "Admin server key is not configured in this deployment.", status: 503 as const };

  return {
    client: createServiceClient(),
    userId: authData.user.id,
  };
}
