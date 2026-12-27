import { NextResponse } from "next/server";
import { getCustomerContext } from "@/lib/server-auth";

export async function GET(request: Request) {
  const customer = await getCustomerContext(request);
  if ("error" in customer) return NextResponse.json({ error: customer.error }, { status: customer.status });
  const { data, error } = await customer.client.from("cafe_reservations")
    .select("id,reference,cafe_id,starts_at,party_size,status,created_at,cafes(name)")
    .eq("customer_id", customer.userId).order("starts_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Could not load your cafe reservations." }, { status: 503 });
  return NextResponse.json({ reservations: data ?? [] });
}

export async function POST(request: Request) {
  const customer = await getCustomerContext(request);
  if ("error" in customer) return NextResponse.json({ error: customer.error }, { status: customer.status });
  let body: { cafeId?: string; startsAt?: string; partySize?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid reservation details." }, { status: 400 }); }
  const startsAt = new Date(String(body.startsAt ?? ""));
  const partySize = Number(body.partySize);
  if (!body.cafeId || Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now() + 15 * 60_000 || !Number.isInteger(partySize) || partySize < 1 || partySize > 20) {
    return NextResponse.json({ error: "Choose a cafe, a future time, and a party size from 1 to 20." }, { status: 400 });
  }
  const [{ data: cafe }, { data: profile }] = await Promise.all([
    customer.client.from("cafes").select("id").eq("id", body.cafeId).eq("status", "PUBLISHED").eq("verification_status", "VERIFIED").maybeSingle(),
    customer.client.from("profiles").select("full_name,email").eq("id", customer.userId).single(),
  ]);
  if (!cafe || !profile) return NextResponse.json({ error: "Cafe or customer profile was not found." }, { status: 404 });
  const { data, error } = await customer.client.from("cafe_reservations").insert({
    cafe_id: cafe.id, customer_id: customer.userId, starts_at: startsAt.toISOString(), party_size: partySize,
    customer_name_snapshot: profile.full_name, customer_email_snapshot: profile.email,
  }).select("id,reference,cafe_id,starts_at,party_size,status,created_at").single();
  if (error || !data) return NextResponse.json({ error: "Could not save your cafe reservation." }, { status: 409 });
  return NextResponse.json({ reservation: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const customer = await getCustomerContext(request);
  if ("error" in customer) return NextResponse.json({ error: customer.error }, { status: customer.status });
  let body: { reservationId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid cancellation request." }, { status: 400 }); }
  if (!body.reservationId) return NextResponse.json({ error: "Reservation is required." }, { status: 400 });
  const { data, error } = await customer.client.from("cafe_reservations").update({ status: "CANCELLED" })
    .eq("id", body.reservationId).eq("customer_id", customer.userId).eq("status", "REQUESTED")
    .select("id,status").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Only your requested reservations can be cancelled." }, { status: 409 });
  return NextResponse.json({ reservation: data });
}
