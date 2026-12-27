import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";
import { toPublicTournament } from "@/lib/public-tournament";

export async function GET() {
  try {
    const client = createServiceClient();
    const { data, error } = await client.from("tournaments").select("id,title,slug,game_type,description,rules,location,starts_at,registration_deadline,total_slots,entry_fee_minor,prize_pool_minor,team_size,image_url,featured,status").eq("status", "PUBLISHED").gte("starts_at", new Date().toISOString()).order("starts_at");
    if (error) return NextResponse.json({ error: "Could not load published tournaments." }, { status: 503 });
    return NextResponse.json({ tournaments: (data ?? []).map(toPublicTournament) });
  } catch { return NextResponse.json({ error: "Tournament database is not configured." }, { status: 503 }); }
}
