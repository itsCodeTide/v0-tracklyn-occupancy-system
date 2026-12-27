import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Tournament database is not configured." }, { status: 503 });
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.from("tournaments").select("id,title,slug,game_type,description,rules,location,starts_at,registration_deadline,total_slots,entry_fee_minor,prize_pool_minor,team_size,image_url,featured,status").eq("slug", slug).eq("status", "PUBLISHED").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Tournament not found." }, { status: 404 });
  return NextResponse.json({ tournament: data });
}
