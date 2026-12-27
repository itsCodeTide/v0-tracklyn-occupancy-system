import crypto from "crypto";
import { NextResponse } from "next/server";
import { isRazorpayConfigured } from "@/lib/payment";

export async function POST(request: Request) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Razorpay is not configured on this deployment." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: "Missing payment verification fields." }, { status: 400 });
    }

    const signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET as string)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (signature !== razorpay_signature) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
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
