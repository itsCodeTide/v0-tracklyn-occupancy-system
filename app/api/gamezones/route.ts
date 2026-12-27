import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ gameZones: [] });
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: venues, error } = await client.from("venues")
    .select("id,name,slug,description,address_line,city,state,timezone,game_titles,venue_facilities(facility),reviews(rating),venue_images(storage_path,alt_text,sort_order),gaming_stations(id,status,hourly_rate_minor,category)")
    .eq("status", "PUBLISHED").eq("approval_status", "APPROVED").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load game zones." }, { status: 503 });
  const gameZones = (venues ?? []).map((venue) => {
    const stations = venue.gaming_stations ?? [];
    const available = stations.filter((station) => station.status === "AVAILABLE");
    const images = [...(venue.venue_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
    return {
      id: venue.id,
      name: venue.name,
      slug: venue.slug,
      description: venue.description,
      address: venue.address_line,
      city: venue.city,
      state: venue.state,
      timezone: venue.timezone,
      imagePath: images[0]?.storage_path ?? null,
      imageUrl: images[0] ? client.storage.from("venue-images").getPublicUrl(images[0].storage_path).data.publicUrl : null,
      totalSeats: stations.length,
      onlineSeats: available.length,
      fromHourlyRateMinor: available.length ? Math.min(...available.map((station) => station.hourly_rate_minor)) : null,
      rating: venue.reviews?.length ? venue.reviews.reduce((sum, review) => sum + Number(review.rating), 0) / venue.reviews.length : null,
      reviewCount: venue.reviews?.length ?? 0,
      amenities: (venue.venue_facilities ?? []).map((row) => row.facility),
      games: venue.game_titles ?? [],
    };
  });
  return NextResponse.json({ gameZones });
}
