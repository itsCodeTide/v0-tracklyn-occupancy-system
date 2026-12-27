import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

const categories = ["PC", "PLAYSTATION", "XBOX", "VR", "RACING_SIMULATOR", "PRIVATE_ROOM", "GENERAL"] as const;

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const venueId = new URL(request.url).searchParams.get("venueId");
  let query = admin.client.from("gaming_stations").select("id,venue_id,name,station_code,category,hourly_rate_minor,status,min_duration_minutes,max_duration_minutes,created_at").order("station_code");
  if (venueId) query = query.eq("venue_id", venueId);
  const { data, error } = await query.limit(500);
  if (error) return NextResponse.json({ error: "Could not load seats." }, { status: 503 });
  return NextResponse.json({ stations: data });
}

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { venueId?: string; stationCode?: string; name?: string; category?: string; description?: string; hardwareSpecs?: string; hourlyRateMinor?: number; minDurationMinutes?: number; maxDurationMinutes?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const stationCode = body.stationCode?.trim().toUpperCase() ?? "";
  const name = body.name?.trim() || stationCode;
  const rate = Number(body.hourlyRateMinor);
  const minDuration = Number(body.minDurationMinutes ?? 60);
  const maxDuration = Number(body.maxDurationMinutes ?? 480);
  const hardwareSpecs = Object.fromEntries((body.hardwareSpecs ?? "").split(",").map((part) => part.trim()).filter(Boolean).map((part) => { const [key, ...values] = part.split(":"); return [key.trim().slice(0, 60), values.join(":").trim().slice(0, 120)]; }).filter(([key, value]) => key && value).slice(0, 20));
  if (!body.venueId || !stationCode || stationCode.length > 40 || name.length > 120 || !categories.includes(body.category as typeof categories[number]) || !Number.isSafeInteger(rate) || rate < 0 || rate > 100_000_000 || !Number.isInteger(minDuration) || !Number.isInteger(maxDuration) || minDuration < 30 || maxDuration > 720 || minDuration > maxDuration || minDuration % 30 !== 0 || maxDuration % 30 !== 0) {
    return NextResponse.json({ error: "Check seat code, category, hourly price in paise, and duration limits." }, { status: 400 });
  }
  const { data: venue, error: venueError } = await admin.client.from("venues").select("id,name").eq("id", body.venueId).maybeSingle();
  if (venueError || !venue) return NextResponse.json({ error: "Game zone was not found." }, { status: 404 });
  const { data: station, error } = await admin.client.from("gaming_stations").insert({
    venue_id: venue.id,
    station_code: stationCode,
    name,
    description: (body.description ?? "").trim().slice(0, 2000),
    hardware_specs: hardwareSpecs,
    category: body.category,
    hourly_rate_minor: rate,
    min_duration_minutes: minDuration,
    max_duration_minutes: maxDuration,
    status: "AVAILABLE",
  }).select("id,venue_id,name,station_code,category,hourly_rate_minor,status").single();
  if (error || !station) return NextResponse.json({ error: "Could not add this seat. Seat codes must be unique within the game zone." }, { status: 409 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: "station.created", target_type: "gaming_station", target_id: station.id, metadata: { venue_id: venue.id, station_code: stationCode } });
  try { await writeAdminEvent(admin.client, admin.userId, "station.created", station.id, { venueId: venue.id, stationCode }); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Could not record seat event." }, { status: 500 }); }
  return NextResponse.json({ station }, { status: 201 });
}

export async function PATCH(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { stationId?: string; status?: string; name?: string; hourlyRateMinor?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!body.stationId || (body.status !== undefined && !["AVAILABLE", "MAINTENANCE", "DISABLED"].includes(body.status)) || (body.name !== undefined && (body.name.trim().length < 1 || body.name.trim().length > 120)) || (body.hourlyRateMinor !== undefined && (!Number.isSafeInteger(body.hourlyRateMinor) || body.hourlyRateMinor < 0 || body.hourlyRateMinor > 100_000_000))) {
    return NextResponse.json({ error: "Seat update is invalid." }, { status: 400 });
  }
  const values = {
    ...(body.status ? { status: body.status } : {}),
    ...(body.name ? { name: body.name.trim() } : {}),
    ...(body.hourlyRateMinor !== undefined ? { hourly_rate_minor: body.hourlyRateMinor } : {}),
  };
  if (Object.keys(values).length === 0) return NextResponse.json({ error: "Choose a seat field to update." }, { status: 400 });
  const { data: station, error } = await admin.client.from("gaming_stations").update(values).eq("id", body.stationId).select("id,venue_id,name,station_code,status,hourly_rate_minor").maybeSingle();
  if (error || !station) return NextResponse.json({ error: "Seat update failed." }, { status: 404 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: "station.updated", target_type: "gaming_station", target_id: station.id, metadata: values });
  try { await writeAdminEvent(admin.client, admin.userId, "station.updated", station.id, values); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Could not record seat event." }, { status: 500 }); }
  return NextResponse.json({ station });
}
