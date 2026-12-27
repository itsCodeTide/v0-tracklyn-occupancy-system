import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";
import { toPublicTournament } from "@/lib/public-tournament";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  try {
    const client = createServiceClient();
    const { data, error } = await client.from("tournaments").select("id,title,slug,game_type,description,rules,location,starts_at,registration_deadline,total_slots,entry_fee_minor,prize_pool_minor,team_size,image_url,featured,status").eq("slug", slug).eq("status", "PUBLISHED").gte("starts_at", new Date().toISOString()).maybeSingle();
    if (error) return NextResponse.json({ error: "Could not load tournament." }, { status: 503 });
    if (!data) return NextResponse.json({ error: "Tournament not found." }, { status: 404 });
    return NextResponse.json({ tournament: toPublicTournament(data) });
  } catch { return NextResponse.json({ error: "Tournament database is not configured." }, { status: 503 }); }
}
