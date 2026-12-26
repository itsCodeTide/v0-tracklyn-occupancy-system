import { NextResponse } from "next/server";
import { getAuthenticatedUser, createServiceClient } from "@/lib/server-auth";
import { createUserServerClient } from "@/lib/user-server-client";
import { getPublicPaymentConfig, isRazorpayConfigured } from "@/lib/payment";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to retry payment." }, { status: 401 });
  if (!isRazorpayConfigured()) return NextResponse.json({ error: "Razorpay is not configured on this deployment." }, { status: 503 });
  let body: { bookingGroupId?: string; idempotencyKey?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid retry request." }, { status: 400 }); }
  if (!body.bookingGroupId || !body.idempotencyKey || !/^[A-Za-z0-9_-]{8,128}$/.test(body.idempotencyKey)) return NextResponse.json({ error: "Booking and retry key are required." }, { status: 400 });

  try {
    const client = createUserServerClient(request);
    const { data: group, error } = await client.from("booking_groups")
      .select("id,reference,customer_id,total_amount_minor,status,payment_status,hold_expires_at")
      .eq("id", body.bookingGroupId).maybeSingle();
    if (error || !group || group.customer_id !== user.id) return NextResponse.json({ error: "Booking was not found." }, { status: 404 });
    if (group.status !== "PENDING_PAYMENT" || !group.hold_expires_at || new Date(group.hold_expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: "This seat hold expired. Choose the seats and time again." }, { status: 409 });
    }
    const service = createServiceClient();
    const { data: existing } = await service.from("payments").select("provider_order_id,amount_minor,status")
      .eq("checkout_idempotency_key", body.idempotencyKey).eq("booking_group_id", group.id).eq("customer_id", user.id).maybeSingle();
    if (existing) {
      return NextResponse.json({ bookingGroupId: group.id, bookingReference: group.reference, order: { id: existing.provider_order_id, amount: existing.amount_minor, currency: "INR" }, publicConfig: getPublicPaymentConfig() });
    }

    const keyId = process.env.RAZORPAY_KEY_ID as string;
    const keySecret = process.env.RAZORPAY_KEY_SECRET as string;
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` },
      body: JSON.stringify({ amount: group.total_amount_minor, currency: "INR", receipt: group.reference, notes: { bookingGroupId: group.id, userId: user.id, retry: "true" } }),
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ error: "Razorpay could not create a retry order." }, { status: 502 });
    const order = await response.json() as { id: string; amount: number; currency: string };
    const { error: saveError } = await service.rpc("record_group_razorpay_order", { p_group: group.id, p_order: order.id, p_amount: group.total_amount_minor, p_key: body.idempotencyKey });
    if (saveError) {
      const { data: raced } = await service.from("payments").select("provider_order_id,amount_minor").eq("checkout_idempotency_key", body.idempotencyKey).eq("booking_group_id", group.id).eq("customer_id", user.id).maybeSingle();
      if (raced) return NextResponse.json({ bookingGroupId: group.id, bookingReference: group.reference, order: { id: raced.provider_order_id, amount: raced.amount_minor, currency: "INR" }, publicConfig: getPublicPaymentConfig() });
      return NextResponse.json({ error: "Payment retry could not be attached to the booking." }, { status: 503 });
    }
    return NextResponse.json({ bookingGroupId: group.id, bookingReference: group.reference, order: { id: order.id, amount: order.amount, currency: order.currency }, publicConfig: getPublicPaymentConfig() });
  } catch {
    return NextResponse.json({ error: "Could not start payment retry." }, { status: 503 });
  }
}
