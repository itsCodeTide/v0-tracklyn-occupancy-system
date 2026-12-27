import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  try {
    const client = createServiceClient();
    const { data: venue, error } = await client.from("venues")
      .select("id,name,slug,description,address_line,city,state,timezone,created_at,game_titles,venue_images(storage_path,alt_text,sort_order),venue_facilities(facility),venue_ratings(id,customer_name,rating,review,created_at),gaming_stations(id,name,station_code,category,description,hardware_specs,hourly_rate_minor,min_duration_minutes,max_duration_minutes,status),venue_operating_hours(weekday,opens_at,closes_at,is_closed)")
      .eq("slug", slug).eq("status", "PUBLISHED").eq("approval_status", "APPROVED").maybeSingle();
    if (error || !venue) return NextResponse.json({ error: "Published game zone not found." }, { status: 404 });
    const images = [...(venue.venue_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
    const ratings = [...(venue.venue_ratings ?? [])].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    return NextResponse.json({ gameZone: { ...venue, amenities: (venue.venue_facilities ?? []).map((item) => item.facility), rating: ratings.length ? ratings.reduce((sum, item) => sum + Number(item.rating), 0) / ratings.length : null, reviewCount: ratings.length, imageUrl: images[0] ? client.storage.from("venue-images").getPublicUrl(images[0].storage_path).data.publicUrl : null, reviews: ratings } });
  } catch { return NextResponse.json({ error: "Game zone database is not configured." }, { status: 503 }); }
}
