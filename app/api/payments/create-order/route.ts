import { NextResponse } from "next/server";
import { getPublicPaymentConfig, isRazorpayConfigured } from "@/lib/payment";

export async function POST(request: Request) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Razorpay is not configured on this deployment." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const amount = Number(body.amount || 0);

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "A valid amount is required." }, { status: 400 });
    }

    const credentials = Buffer.from(
      `${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");

    const payload = {
      amount: Math.round(amount * 100),
      currency: "INR",
      receipt: body.receipt || `trk_${Date.now()}`,
      notes: body.notes || {},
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
