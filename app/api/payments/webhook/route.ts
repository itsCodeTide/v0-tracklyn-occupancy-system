import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";

type PaymentEntity = { id?: string; order_id?: string; amount?: number; status?: string; error_code?: string | null };

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Razorpay webhook secret is not configured." }, { status: 503 });
  const signature = request.headers.get("x-razorpay-signature");
  const eventId = request.headers.get("x-razorpay-event-id");
  if (!signature || !/^[a-f\d]{64}$/i.test(signature) || !eventId || eventId.length > 160) {
    return NextResponse.json({ error: "Webhook signature or event ID is missing." }, { status: 400 });
  }

  const rawBody = await request.text();
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest();
  const received = Buffer.from(signature, "hex");
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  try {
    const payload = JSON.parse(rawBody) as { event?: string; payload?: { payment?: { entity?: PaymentEntity }; order?: { entity?: { id?: string } } } };
    const event = payload.event ?? "";
    let payment = payload.payload?.payment?.entity;
    if (event === "order.paid" && !payment?.id) {
      const orderId = payload.payload?.order?.entity?.id;
      const keyId = process.env.RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!orderId || !keyId || !keySecret) return NextResponse.json({ error: "Order event cannot be reconciled." }, { status: 503 });
      const response = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`, {
        headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` }, cache: "no-store",
      });
      if (!response.ok) return NextResponse.json({ error: "Could not fetch payments for the paid order." }, { status: 502 });
      const result = await response.json() as { items?: PaymentEntity[] };
      payment = result.items?.find((item) => item.status === "captured") ?? result.items?.[0];
    }

    if (!["payment.authorized", "payment.captured", "payment.failed", "order.paid"].includes(event)) {
      return NextResponse.json({ received: true, ignored: true });
    }
    if (!payment?.id || !payment.order_id || !Number.isInteger(payment.amount)) {
      return NextResponse.json({ error: "Webhook payment details are incomplete." }, { status: 400 });
    }
    const paymentStatus = event === "payment.failed" ? "FAILED" : event === "payment.authorized" ? "AUTHORIZED" : payment.status === "captured" ? "CAPTURED" : "AUTHORIZED";
    const service = createServiceClient();
    const payloadHash = crypto.createHash("sha256").update(rawBody).digest("hex");
    const { error } = await service.rpc("record_razorpay_payment_event", {
      p_order: payment.order_id,
      p_payment: payment.id,
      p_amount: payment.amount,
      p_payment_status: paymentStatus,
      p_event: eventId,
      p_sha256: payloadHash,
      p_failure_code: payment.error_code ?? null,
    });
    if (error) {
      console.error("Razorpay webhook reconciliation failed.", { event, eventId, error: error.message });
      return NextResponse.json({ error: "Payment webhook could not be reconciled." }, { status: 503 });
    }
    return NextResponse.json({ received: true, event, paymentStatus });
  } catch (error) {
    console.error("Razorpay webhook payload processing failed.", error);
    return NextResponse.json({ error: "Webhook payload could not be processed." }, { status: 400 });
  }
}
