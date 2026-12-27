import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Game zone database is not configured." }, { status: 503 });
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: venue, error } = await client.from("venues")
    .select("id,name,slug,description,address_line,city,state,timezone,game_titles,venue_facilities(facility),reviews(rating),venue_images(storage_path,alt_text,sort_order),gaming_stations(id,name,station_code,category,description,hardware_specs,hourly_rate_minor,min_duration_minutes,max_duration_minutes,status),venue_operating_hours(weekday,opens_at,closes_at,is_closed)")
    .eq("slug", slug).eq("status", "PUBLISHED").eq("approval_status", "APPROVED").maybeSingle();
  if (error || !venue) return NextResponse.json({ error: "Game zone not found." }, { status: 404 });
  const images = [...(venue.venue_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const rating = venue.reviews?.length ? venue.reviews.reduce((sum, review) => sum + Number(review.rating), 0) / venue.reviews.length : null;
  return NextResponse.json({ gameZone: { ...venue, rating, reviewCount: venue.reviews?.length ?? 0, amenities: (venue.venue_facilities ?? []).map((item) => item.facility), imagePath: images[0]?.storage_path ?? null, imageUrl: images[0] ? client.storage.from("venue-images").getPublicUrl(images[0].storage_path).data.publicUrl : null } });
}
