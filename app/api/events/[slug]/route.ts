import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";
import { toPublicEvent } from "@/lib/public-event";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  try {
    const client = createServiceClient();
    const { data, error } = await client.from("events").select("id,title,slug,description,image_url,location,starts_at,price_minor,category,total_seats,available_seats,featured,organizer").eq("slug", slug).eq("status", "PUBLISHED").gte("starts_at", new Date().toISOString()).maybeSingle();
    if (error) return NextResponse.json({ error: "Could not load event." }, { status: 503 });
    if (!data) return NextResponse.json({ error: "Event not found." }, { status: 404 });
    return NextResponse.json({ event: toPublicEvent(data) });
  } catch { return NextResponse.json({ error: "Event database is not configured." }, { status: 503 }); }
}
