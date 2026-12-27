import crypto from "crypto";
import { NextResponse } from "next/server";
import { isRazorpayConfigured } from "@/lib/payment";
import { getCustomerContext } from "@/lib/server-auth";

export async function POST(request: Request) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Razorpay is not configured on this deployment." },
      { status: 503 }
    );
  }

  try {
    const context = await getCustomerContext(request);
    if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
    const body = await request.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId, paymentMethod } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: "Missing payment verification fields." }, { status: 400 });
    }

    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET as string)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expected = Buffer.from(signature, "hex");
    const provided = Buffer.from(String(razorpay_signature), "hex");
    if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    const { data: booking, error: bookingError } = await context.client.from("app_bookings")
      .select("id,user_id,total_price_minor,booking_status,payment_status,payment_method,transaction_ref,provider_order_id")
      .eq("id", bookingId).eq("user_id", context.userId).maybeSingle();
    if (bookingError) throw bookingError;
    if (booking?.payment_status === "paid" && booking.transaction_ref === razorpay_payment_id && booking.provider_order_id === razorpay_order_id) {
      return NextResponse.json({ success: true, transactionRef: razorpay_payment_id, providerOrderId: razorpay_order_id });
    }
    if (!booking || booking.booking_status !== "pending" || booking.payment_status !== "pending" || booking.provider_order_id !== razorpay_order_id) {
      return NextResponse.json({ error: "Payment order does not match this booking." }, { status: 409 });
    }
    const credentials = Buffer.from(`${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, {
      headers: { Authorization: `Basic ${credentials}` }, cache: "no-store",
    });
    if (!paymentResponse.ok) return NextResponse.json({ error: "Payment could not be confirmed with Razorpay." }, { status: 502 });
    const providerPayment = await paymentResponse.json();
    if (providerPayment.order_id !== razorpay_order_id || Number(providerPayment.amount) !== Number(booking.total_price_minor) || providerPayment.status !== "captured") {
      return NextResponse.json({ error: "Razorpay payment details do not match the booking." }, { status: 409 });
    }
    const { data: paymentId, error: confirmError } = await context.client.rpc("confirm_app_booking_payment", {
      p_booking_id: booking.id, p_user_id: context.userId, p_provider: "razorpay",
      p_payment_method: paymentMethod || "upi", p_transaction_ref: razorpay_payment_id,
      p_provider_order_id: razorpay_order_id, p_amount_minor: Number(booking.total_price_minor),
    });
    if (confirmError) throw confirmError;

    return NextResponse.json({
      success: true,
      paymentId,
      transactionRef: razorpay_payment_id,
      providerOrderId: razorpay_order_id,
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
