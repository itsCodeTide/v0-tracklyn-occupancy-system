import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const venueId = params.get("venueId");
  const startsAt = params.get("startsAt");
  const endsAt = params.get("endsAt");
  const startDate = new Date(startsAt ?? "");
  const endDate = new Date(endsAt ?? "");
  if (!venueId || !startsAt || !endsAt || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) return NextResponse.json({ error: "Valid game zone and time range are required." }, { status: 400 });
  let client;
  try { client = createServiceClient(); } catch { return NextResponse.json({ error: "Game zone database is not configured." }, { status: 503 }); }
  const { data: venue } = await client.from("venues").select("id").eq("id", venueId).eq("status", "PUBLISHED").eq("approval_status", "APPROVED").maybeSingle();
  if (!venue) return NextResponse.json({ error: "Game zone not found." }, { status: 404 });
  const { data: stations, error } = await client.from("gaming_stations").select("id,name,station_code,category,description,hardware_specs,hourly_rate_minor,min_duration_minutes,max_duration_minutes,status")
    .eq("venue_id", venueId).eq("status", "AVAILABLE").order("station_code");
  if (error) return NextResponse.json({ error: "Could not load seat availability." }, { status: 503 });
  const { data: bookings, error: bookingError } = await client.from("bookings").select("station_id")
    .eq("venue_id", venueId).in("status", ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN"])
    .or(`status.neq.PENDING_PAYMENT,hold_expires_at.gt.${new Date().toISOString()}`)
    .lt("starts_at", endsAt).gt("ends_at", startsAt);
  if (bookingError) return NextResponse.json({ error: "Could not load seat availability." }, { status: 503 });
  const occupied = new Set((bookings ?? []).map((booking) => booking.station_id));
  return NextResponse.json({ stations: (stations ?? []).map((station) => ({ ...station, available: !occupied.has(station.id) })) });
}
