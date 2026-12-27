import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";
import { toPublicEvent } from "@/lib/public-event";

export async function GET() {
  try {
    const client = createServiceClient();
    const { data, error } = await client.from("events").select("id,title,slug,description,image_url,location,starts_at,price_minor,category,total_seats,available_seats,featured,organizer").eq("status", "PUBLISHED").gte("starts_at", new Date().toISOString()).order("starts_at");
    if (error) return NextResponse.json({ error: "Could not load published events." }, { status: 503 });
    return NextResponse.json({ events: (data ?? []).map(toPublicEvent) });
  } catch { return NextResponse.json({ error: "Event database is not configured." }, { status: 503 }); }
}
