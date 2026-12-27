import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ tournaments: [] });
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.from("tournaments").select("id,title,slug,game_type,description,rules,location,starts_at,registration_deadline,total_slots,entry_fee_minor,prize_pool_minor,team_size,image_url,featured,status").eq("status", "PUBLISHED").order("starts_at");
  if (error) return NextResponse.json({ error: "Could not load published tournaments." }, { status: 503 });
  return NextResponse.json({ tournaments: data ?? [] });
}
