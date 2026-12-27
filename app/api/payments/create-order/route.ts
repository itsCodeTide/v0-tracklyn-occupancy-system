import { NextResponse } from "next/server";
import { getPublicPaymentConfig, isRazorpayConfigured } from "@/lib/payment";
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
    const bookingId = String(body.bookingId || "");
    if (!bookingId) return NextResponse.json({ error: "A booking is required." }, { status: 400 });
    const { data: booking, error: bookingError } = await context.client.from("app_bookings")
      .select("id,user_id,total_price_minor,booking_status,payment_status")
      .eq("id", bookingId).eq("user_id", context.userId).maybeSingle();
    if (bookingError) throw bookingError;
    if (!booking || booking.booking_status !== "pending" || booking.payment_status !== "pending" || Number(booking.total_price_minor) <= 0) {
      return NextResponse.json({ error: "This booking is not available for payment." }, { status: 409 });
    }

    const credentials = Buffer.from(
      `${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");

    const payload = {
      amount: Number(booking.total_price_minor),
      currency: "INR",
      receipt: body.receipt || `trk_${Date.now()}`,
      notes: { bookingId },
    };

    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    if (!response.ok) {
      const message = await response.text();
      return NextResponse.json(
        { error: "Unable to create payment order.", details: message },
        { status: 502 }
      );
    }

    const order = await response.json();
    const { error: saveOrderError } = await context.client.from("app_bookings")
      .update({ provider_order_id: order.id }).eq("id", bookingId).eq("user_id", context.userId)
      .eq("booking_status", "pending").eq("payment_status", "pending");
    if (saveOrderError) throw saveOrderError;
    return NextResponse.json({
      provider: "razorpay",
      order,
      publicConfig: getPublicPaymentConfig(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Unexpected payment gateway error.",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
