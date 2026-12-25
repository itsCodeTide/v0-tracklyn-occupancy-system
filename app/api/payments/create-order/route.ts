import crypto from "crypto";
import { NextResponse } from "next/server";
import { getPublicPaymentConfig, isRazorpayConfigured } from "@/lib/payment";
import { cafeItems, events, gamingZones, tournaments } from "@/lib/seed-data";
import { getAuthenticatedUser } from "@/lib/server-auth";

const catalogPrice = (itemType: string, itemId: string): number | null => {
  if (itemType === "gamingzone") return gamingZones.find((item) => item.id === itemId || item.slug === itemId)?.priceInr ?? null;
  if (itemType === "event") return events.find((item) => item.id === itemId || item.slug === itemId)?.priceInr ?? null;
  if (itemType === "tournament") return tournaments.find((item) => item.id === itemId || item.slug === itemId)?.entryFeeInr ?? null;
  if (itemType === "cafe") return cafeItems.find((item) => item.id === itemId)?.priceInr ?? null;
  return null;
};

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to create a payment order." }, { status: 401 });

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Razorpay is not configured on this deployment." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const { itemType, itemId } = body;
    const quantity = Number(body.quantity);
    const unitPriceInr = catalogPrice(itemType, itemId);

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20 || unitPriceInr === null) {
      return NextResponse.json({ error: "A valid catalog item and quantity (1–20) are required." }, { status: 400 });
    }
    const subtotalInr = unitPriceInr * quantity;
    const amountPaise = (subtotalInr + Math.round(subtotalInr * 0.18) + 29) * 100;
    const receipt = `trk_${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;

    const credentials = Buffer.from(
      `${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");

    const payload = {
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: { itemType, itemId, quantity: String(quantity), userId: user.id },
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
      return NextResponse.json(
        { error: "Unable to create payment order." },
        { status: 502 }
      );
    }

    const order = await response.json();
    return NextResponse.json({
      provider: "razorpay",
      order,
      itemType,
      itemId,
      quantity,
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
