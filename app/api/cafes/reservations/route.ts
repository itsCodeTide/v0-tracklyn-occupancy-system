import { NextResponse } from "next/server";
import { getAuthenticatedUser, createServiceClient } from "@/lib/server-auth";
import { createUserServerClient } from "@/lib/user-server-client";
import { writeAdminEvent } from "@/lib/admin-events";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to view cafe reservations." }, { status: 401 });
  try {
    const client = createUserServerClient(request);
    const { data, error } = await client.from("cafe_reservations")
      .select("id,reference,cafe_id,starts_at,party_size,status,cafes(name,city)")
      .eq("customer_id", user.id).order("starts_at", { ascending: false }).limit(100);
    if (error) return NextResponse.json({ error: "Could not load saved cafe reservations." }, { status: 503 });
    return NextResponse.json({ reservations: data ?? [] });
  } catch { return NextResponse.json({ error: "Could not load saved cafe reservations." }, { status: 503 }); }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to reserve a cafe visit." }, { status: 401 });
  let body: { cafeId?: string; startsAt?: string; partySize?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const startsAt = new Date(body.startsAt ?? "");
  const partySize = Number(body.partySize);
  if (!body.cafeId || Number.isNaN(startsAt.getTime()) || startsAt <= new Date(Date.now() + 10 * 60_000) || startsAt > new Date(Date.now() + 90 * 24 * 60 * 60_000) || !Number.isInteger(partySize) || partySize < 1 || partySize > 20) {
    return NextResponse.json({ error: "Choose a verified cafe, a future time within 90 days, and a party size from 1 to 20." }, { status: 400 });
  }
  try {
    const userClient = createUserServerClient(request);
    const { data: profile, error: profileError } = await userClient.from("profiles").select("full_name,email,account_status").eq("id", user.id).maybeSingle();
    if (profileError || !profile || profile.account_status !== "ACTIVE") return NextResponse.json({ error: "An active customer profile is required." }, { status: 403 });
    const service = createServiceClient();
    const { data: cafe } = await service.from("cafes").select("id,name").eq("id", body.cafeId).eq("status", "PUBLISHED").eq("verification_status", "VERIFIED").maybeSingle();
    if (!cafe) return NextResponse.json({ error: "Cafe is not available for reservations." }, { status: 404 });
    const { data: reservation, error } = await service.from("cafe_reservations").insert({
      cafe_id: cafe.id,
      customer_id: user.id,
      starts_at: startsAt.toISOString(),
      party_size: partySize,
      status: "REQUESTED",
      customer_name_snapshot: profile.full_name || user.user_metadata.full_name || "Customer",
      customer_email_snapshot: profile.email || user.email || "",
    }).select("id,reference,cafe_id,starts_at,party_size,status").single();
    if (error || !reservation) return NextResponse.json({ error: "Could not save the cafe reservation." }, { status: 503 });
    await service.from("audit_logs").insert({ actor_id: user.id, action: "cafe.reservation_requested", target_type: "cafe_reservation", target_id: reservation.id, metadata: { cafe_id: cafe.id, party_size: partySize } });
    try { await writeAdminEvent(service, user.id, "cafe.reservation_requested", reservation.id, { cafeId: cafe.id, partySize, startsAt: reservation.starts_at }); }
    catch { return NextResponse.json({ error: "Reservation saved, but its integration event could not be queued." }, { status: 503 }); }
    return NextResponse.json({ reservation: { ...reservation, cafe_name: cafe.name } }, { status: 201 });
  } catch { return NextResponse.json({ error: "Cafe reservation service is unavailable." }, { status: 503 }); }
}
