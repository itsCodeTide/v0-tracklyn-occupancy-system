import crypto from "crypto";
import { NextResponse } from "next/server";
import { isRazorpayConfigured } from "@/lib/payment";
import { getAuthenticatedUser } from "@/lib/server-auth";
import { createServiceClient } from "@/lib/server-auth";
import { createUserServerClient } from "@/lib/user-server-client";
import { writeAdminEvent } from "@/lib/admin-events";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to verify payment." }, { status: 401 });

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Razorpay is not configured on this deployment." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string"
    ) {
      return NextResponse.json({ error: "Missing payment verification fields." }, { status: 400 });
    }

    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET as string)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expected = Buffer.from(signature, "hex");
    const received = Buffer.from(razorpay_signature, "hex");
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    const credentials = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");
    const paymentResponse = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`,
      { headers: { Authorization: `Basic ${credentials}` }, cache: "no-store" }
    );
    if (!paymentResponse.ok) {
      return NextResponse.json({ error: "Unable to validate the payment with Razorpay." }, { status: 502 });
    }
    const payment = await paymentResponse.json();
    if (
      payment.order_id !== razorpay_order_id ||
      payment.status !== "captured" ||
      !Number.isInteger(payment.amount) ||
      payment.currency !== "INR"
    ) {
      return NextResponse.json({ error: "Payment is not captured against the supplied order." }, { status: 409 });
    }
    const orderResponse = await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpay_order_id)}`,
      { headers: { Authorization: `Basic ${credentials}` }, cache: "no-store" }
    );
    if (!orderResponse.ok) {
      return NextResponse.json({ error: "Unable to validate the payment order." }, { status: 502 });
    }
    const order = await orderResponse.json();
    if (order.notes?.userId !== user.id || order.amount !== payment.amount || order.currency !== payment.currency) {
      return NextResponse.json({ error: "Payment does not match this account or order." }, { status: 403 });
    }

    if (typeof order.notes?.bookingId === "string") {
      const userClient = createUserServerClient(request);
      const { data: booking, error: bookingError } = await userClient.from("bookings")
        .select("id,total_amount_minor,customer_id").eq("id", order.notes.bookingId).maybeSingle();
      if (bookingError || !booking || booking.customer_id !== user.id || Number(booking.total_amount_minor) !== payment.amount) {
        return NextResponse.json({ error: "Booking does not match this payment." }, { status: 403 });
      }
      const payloadHash = crypto.createHash("sha256").update(JSON.stringify({ razorpay_order_id, razorpay_payment_id, amount: payment.amount })).digest("hex");
      const service = createServiceClient();
      const { error: recordError } = await service.rpc("record_verified_razorpay_payment", {
        p_booking: booking.id,
        p_order: razorpay_order_id,
        p_payment: razorpay_payment_id,
        p_amount: payment.amount,
        p_event: `checkout.verify.${razorpay_payment_id}`,
        p_sha256: payloadHash,
      });
      if (recordError) return NextResponse.json({ error: recordError.message }, { status: 409 });
      try {
        await writeAdminEvent(service, user.id, "payment.captured", booking.id, { provider: "RAZORPAY", paymentId: razorpay_payment_id, amountMinor: payment.amount });
      } catch {
        return NextResponse.json({ error: "Payment was verified, but its event could not be queued." }, { status: 503 });
      }
    }

    return NextResponse.json({
      success: true,
      transactionRef: razorpay_payment_id,
      providerOrderId: razorpay_order_id,
      amountPaise: payment.amount,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Unable to verify payment.",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
