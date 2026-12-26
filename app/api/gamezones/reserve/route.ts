import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server-auth";
import { createServiceClient } from "@/lib/server-auth";
import { createUserServerClient } from "@/lib/user-server-client";
import { getPublicPaymentConfig, isRazorpayConfigured } from "@/lib/payment";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in before reserving a seat." }, { status: 401 });
  if (!isRazorpayConfigured()) return NextResponse.json({ error: "Online payment is not configured for this deployment." }, { status: 503 });
  let body: { stationId?: string; stationIds?: string[]; startsAt?: string; endsAt?: string; idempotencyKey?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const stationIds: unknown = Array.isArray(body.stationIds) ? body.stationIds : (body.stationId ? [body.stationId] : []);
  if (!Array.isArray(stationIds) || stationIds.length < 1 || stationIds.length > 8 || stationIds.some((id) => typeof id !== "string" || id.length > 64) || !body.startsAt || !body.endsAt || !body.idempotencyKey || !/^[A-Za-z0-9_-]{8,128}$/.test(body.idempotencyKey)) {
    return NextResponse.json({ error: "Choose between one and eight seats and provide valid booking times." }, { status: 400 });
  }
  const startsAt = new Date(body.startsAt);
  const endsAt = new Date(body.endsAt);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) return NextResponse.json({ error: "Invalid booking times." }, { status: 400 });
  try {
    const userClient = createUserServerClient(request);
    const { data: hold, error: holdError } = await userClient.rpc("create_booking_group_hold", {
      p_stations: stationIds as string[],
      p_start: startsAt.toISOString(),
      p_end: endsAt.toISOString(),
      p_key: body.idempotencyKey,
    });
    if (holdError || !hold?.[0]) return NextResponse.json({ error: holdError?.message ?? "Could not reserve this seat." }, { status: 409 });
    const booking = hold[0] as { group_id: string; booking_reference: string; amount_minor: number; expires_at: string };
    const checkoutKey = `checkout_${body.idempotencyKey}`;
    const service = createServiceClient();
    const { data: previousPayment } = await service.from("payments").select("provider_order_id,amount_minor")
      .eq("booking_group_id", booking.group_id).eq("checkout_idempotency_key", checkoutKey).eq("customer_id", user.id).maybeSingle();
    if (previousPayment) {
      return NextResponse.json({ bookingGroupId: booking.group_id, bookingReference: booking.booking_reference, amountMinor: booking.amount_minor, expiresAt: booking.expires_at, order: { id: previousPayment.provider_order_id, amount: previousPayment.amount_minor, currency: "INR" }, publicConfig: getPublicPaymentConfig() }, { status: 200 });
    }
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
      body: JSON.stringify({ amount: booking.amount_minor, currency: "INR", receipt: booking.booking_reference, notes: { bookingGroupId: booking.group_id, userId: user.id } }),
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ error: "Payment provider could not create an order. The seat hold will expire automatically." }, { status: 502 });
    const order = await response.json() as { id: string; amount: number; currency: string };
    const { error: saveError } = await service.rpc("record_group_razorpay_order", {
      p_group: booking.group_id,
      p_order: order.id,
      p_amount: booking.amount_minor,
      p_key: checkoutKey,
    });
    if (saveError) {
      const { data: racedPayment } = await service.from("payments").select("provider_order_id,amount_minor")
        .eq("booking_group_id", booking.group_id).eq("checkout_idempotency_key", checkoutKey).eq("customer_id", user.id).maybeSingle();
      if (racedPayment) return NextResponse.json({ bookingGroupId: booking.group_id, bookingReference: booking.booking_reference, amountMinor: booking.amount_minor, expiresAt: booking.expires_at, order: { id: racedPayment.provider_order_id, amount: racedPayment.amount_minor, currency: "INR" }, publicConfig: getPublicPaymentConfig() }, { status: 200 });
      return NextResponse.json({ error: "Payment order could not be attached to the booking." }, { status: 503 });
    }
    return NextResponse.json({ bookingGroupId: booking.group_id, bookingReference: booking.booking_reference, amountMinor: booking.amount_minor, expiresAt: booking.expires_at, order: { id: order.id, amount: order.amount, currency: order.currency }, publicConfig: getPublicPaymentConfig() }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create the reservation." }, { status: 503 });
  }
}
