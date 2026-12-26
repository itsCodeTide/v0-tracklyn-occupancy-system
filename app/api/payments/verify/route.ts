import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isRazorpayConfigured } from "@/lib/payment";
import { getAuthenticatedUser, createServiceClient } from "@/lib/server-auth";
import { createUserServerClient } from "@/lib/user-server-client";
import { writeAdminEvent } from "@/lib/admin-events";

type RazorpayPayment = { id: string; order_id: string; status: string; amount: number; currency: string };

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to verify payment." }, { status: 401 });
  if (!isRazorpayConfigured()) return NextResponse.json({ error: "Razorpay is not configured on this deployment." }, { status: 503 });

  try {
    const body = await request.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
    if (typeof razorpay_order_id !== "string" || typeof razorpay_payment_id !== "string" || typeof razorpay_signature !== "string" || !/^[a-f\d]{64}$/i.test(razorpay_signature)) {
      return NextResponse.json({ error: "Missing or invalid payment verification fields." }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID as string;
    const keySecret = process.env.RAZORPAY_KEY_SECRET as string;
    const signature = crypto.createHmac("sha256", keySecret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
    const expected = Buffer.from(signature, "hex");
    const received = Buffer.from(razorpay_signature, "hex");
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    const authorization = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
    const orderResponse = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpay_order_id)}`, { headers: { Authorization: authorization }, cache: "no-store" });
    if (!orderResponse.ok) return NextResponse.json({ error: "Unable to validate the payment order." }, { status: 502 });
    const order = await orderResponse.json();
    if (order.notes?.userId !== user.id || !Number.isInteger(order.amount) || order.currency !== "INR") {
      return NextResponse.json({ error: "Payment order does not match this account." }, { status: 403 });
    }

    let orderOwnerValid = false;
    if (typeof order.notes?.bookingId === "string") {
      const userClient = createUserServerClient(request);
      const { data, error } = await userClient.from("bookings").select("id,total_amount_minor,customer_id").eq("id", order.notes.bookingId).maybeSingle();
      if (error || !data || data.customer_id !== user.id || Number(data.total_amount_minor) !== order.amount) {
        return NextResponse.json({ error: "Booking does not match this payment." }, { status: 403 });
      }
      orderOwnerValid = true;
    } else if (typeof order.notes?.bookingGroupId === "string") {
      const userClient = createUserServerClient(request);
      const { data, error } = await userClient.from("booking_groups").select("id,total_amount_minor,customer_id").eq("id", order.notes.bookingGroupId).maybeSingle();
      if (error || !data || data.customer_id !== user.id || Number(data.total_amount_minor) !== order.amount) {
        return NextResponse.json({ error: "Seat booking group does not match this payment." }, { status: 403 });
      }
      orderOwnerValid = true;
    }
    if (!orderOwnerValid) {
      return NextResponse.json({ error: "This payment order is not attached to a saved booking." }, { status: 409 });
    }

    const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, { headers: { Authorization: authorization }, cache: "no-store" });
    if (!paymentResponse.ok) return NextResponse.json({ error: "Unable to validate the payment with Razorpay." }, { status: 502 });
    let payment = await paymentResponse.json() as RazorpayPayment;
    if (payment.order_id !== razorpay_order_id || payment.amount !== order.amount || payment.currency !== order.currency) {
      return NextResponse.json({ error: "Payment amount or order does not match." }, { status: 409 });
    }

    if (payment.status === "authorized") {
      const captureResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}/capture`, {
        method: "POST",
        headers: { Authorization: authorization, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: order.amount, currency: order.currency }),
        cache: "no-store",
      });
      if (captureResponse.ok) payment = await captureResponse.json() as RazorpayPayment;
      else {
        // Automatic capture can win the race after the initial payment fetch.
        const latestResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, { headers: { Authorization: authorization }, cache: "no-store" });
        if (!latestResponse.ok) return NextResponse.json({ error: "Payment was authorized but could not be captured. Check Razorpay payment capture settings." }, { status: 502 });
        payment = await latestResponse.json() as RazorpayPayment;
      }
    }
    if (payment.order_id !== razorpay_order_id || payment.amount !== order.amount || payment.currency !== "INR" || payment.status !== "captured") {
      return NextResponse.json({ error: "Payment has not been captured. The booking is not confirmed." }, { status: 409 });
    }

    {
      const payloadHash = crypto.createHash("sha256").update(JSON.stringify({ razorpay_order_id, razorpay_payment_id, amount: payment.amount })).digest("hex");
      const service = createServiceClient();
      const { error } = await service.rpc("record_razorpay_payment_event", {
        p_order: razorpay_order_id,
        p_payment: razorpay_payment_id,
        p_amount: payment.amount,
        p_payment_status: "CAPTURED",
        p_event: `checkout.verify.${razorpay_payment_id}`,
        p_sha256: payloadHash,
        p_failure_code: null,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 409 });
      const bookingGroupId = typeof order.notes?.bookingGroupId === "string" ? order.notes.bookingGroupId : null;
      const bookingId = typeof order.notes?.bookingId === "string" ? order.notes.bookingId : null;
      try { await writeAdminEvent(service, user.id, "payment.captured", bookingGroupId ?? bookingId ?? razorpay_order_id, { provider: "RAZORPAY", paymentId: razorpay_payment_id, amountMinor: payment.amount }); }
      catch (error) { console.error("Payment event could not be queued after booking reconciliation.", error); }
      if (bookingGroupId) {
        const { data: bookingGroup } = await service.from("booking_groups").select("status,payment_status").eq("id", bookingGroupId).maybeSingle();
        if (bookingGroup?.payment_status === "REFUND_PENDING") {
          return NextResponse.json({ success: true, transactionRef: razorpay_payment_id, providerOrderId: razorpay_order_id, amountPaise: payment.amount, bookingStatus: "REFUND_PENDING", message: "Payment captured after the seat hold expired. A refund review has been opened." });
        }
      }
    }

    return NextResponse.json({ success: true, transactionRef: razorpay_payment_id, providerOrderId: razorpay_order_id, amountPaise: payment.amount, status: payment.status });
  } catch (error) {
    return NextResponse.json({ error: "Unable to verify payment.", details: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
