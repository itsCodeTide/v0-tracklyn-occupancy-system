import crypto from "crypto";
import { NextResponse } from "next/server";
import { isRazorpayConfigured } from "@/lib/payment";
import { getAuthenticatedUser } from "@/lib/server-auth";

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
