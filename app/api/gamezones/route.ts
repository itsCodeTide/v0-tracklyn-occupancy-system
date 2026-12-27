import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";

export async function GET() {
  try {
    const client = createServiceClient();
    const { data, error } = await client.from("venues")
      .select("id,name,slug,description,address_line,city,state,created_at,game_titles,venue_images(storage_path,alt_text,sort_order),venue_facilities(facility),venue_ratings(rating),gaming_stations(id,status,hourly_rate_minor)")
      .eq("status", "PUBLISHED").eq("approval_status", "APPROVED").order("created_at", { ascending: false });
    if (error) return NextResponse.json({ error: "Could not load published game zones." }, { status: 503 });
    const gameZones = (data ?? []).map((venue) => {
      const stations = venue.gaming_stations ?? [];
      const activeStations = stations.filter((station) => station.status === "AVAILABLE");
      const images = [...(venue.venue_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
      const ratings = venue.venue_ratings ?? [];
      return { id: venue.id, title: venue.name, slug: venue.slug, description: venue.description, location: [venue.city, venue.address_line].filter(Boolean).join(", "), imageUrls: images[0] ? [client.storage.from("venue-images").getPublicUrl(images[0].storage_path).data.publicUrl] : [], gameName: (venue.game_titles ?? []).join(", ") || "Gaming zone", games: venue.game_titles ?? [], amenities: (venue.venue_facilities ?? []).map((item) => item.facility), totalSeats: stations.length, availableSeats: activeStations.length, priceInr: activeStations.length ? Math.ceil(Math.min(...activeStations.map((station) => Number(station.hourly_rate_minor))) / 100) : 0, rating: ratings.length ? ratings.reduce((sum, item) => sum + Number(item.rating), 0) / ratings.length : 0, reviewCount: ratings.length, isFeatured: false, occupancyStatus: activeStations.length ? "available" : "full", createdAt: venue.created_at };
    });
    return NextResponse.json({ gameZones });
  } catch { return NextResponse.json({ error: "Game zone database is not configured." }, { status: 503 }); }
}
