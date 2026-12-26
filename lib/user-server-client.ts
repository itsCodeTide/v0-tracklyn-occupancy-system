import { createClient } from "@supabase/supabase-js";
import { getBearerToken } from "@/lib/server-auth";

export function createUserServerClient(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = getBearerToken(request);
  if (!url || !key || !token) throw new Error("Supabase session configuration is missing.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}
