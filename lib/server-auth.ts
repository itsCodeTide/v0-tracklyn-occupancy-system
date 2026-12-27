import { createClient } from "@supabase/supabase-js";

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export function createServiceClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("Supabase server configuration is missing.");
  return createClient(url, secret, options);
}

export function getBearerToken(request: Request) {
  return request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? null;
}

export async function getCustomerContext(request: Request) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = getBearerToken(request);
  if (!url || !publicKey) return { error: "Supabase server configuration is missing.", status: 503 as const };
  if (!token) return { error: "Sign in is required.", status: 401 as const };
  const authClient = createClient(url, publicKey, options);
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) return { error: "Your session is invalid or expired.", status: 401 as const };
  let client;
  try { client = createServiceClient(); } catch { return { error: "Supabase server key is not configured.", status: 503 as const }; }
  const { data: profile, error: profileError } = await client.from("profiles").select("account_status").eq("id", data.user.id).maybeSingle();
  if (profileError) return { error: "Customer account could not be checked.", status: 503 as const };
  if (!profile || profile.account_status !== "ACTIVE") return { error: "An active customer account is required.", status: 403 as const };
  return { client, userId: data.user.id };
}

export async function getAdminContext(request: Request) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = getBearerToken(request);
  if (!url || !publicKey) return { error: "Supabase admin configuration is missing.", status: 503 as const };
  if (!token) return { error: "Sign in is required.", status: 401 as const };
  const authClient = createClient(url, publicKey, options);
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return { error: "Your session is invalid or expired.", status: 401 as const };
  let client;
  try { client = createServiceClient(); } catch { return { error: "Admin server key is not configured.", status: 503 as const }; }
  const { data: profile, error } = await client.from("profiles").select("role,account_status").eq("id", authData.user.id).maybeSingle();
  if (error) return { error: "Admin role could not be checked. Apply the database SQL first.", status: 503 as const };
  if (!profile || profile.role !== "SUPER_ADMIN" || profile.account_status !== "ACTIVE") return { error: "An active super admin account is required.", status: 403 as const };
  return { client, userId: authData.user.id };
}
