import { NextResponse } from "next/server";
import { getCustomerContext } from "@/lib/server-auth";

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_PAYMENTS !== "true") {
    return NextResponse.json({ error: "Demo payments are disabled." }, { status: 403 });
  }
  try {
    const context = await getCustomerContext(request);
    if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
    const body = await request.json();
    const { data: booking, error } = await context.client.from("app_bookings")
      .select("id,total_price_minor,booking_status,payment_status")
      .eq("id", String(body.bookingId || "")).eq("user_id", context.userId).maybeSingle();
    if (error) throw error;
    if (!booking || booking.booking_status !== "pending" || booking.payment_status !== "pending") {
      return NextResponse.json({ error: "This booking is not available for payment." }, { status: 409 });
    }
    const transactionRef = `demo_${crypto.randomUUID()}`;
    const { data: paymentId, error: confirmError } = await context.client.rpc("confirm_app_booking_payment", {
      p_booking_id: booking.id, p_user_id: context.userId, p_provider: "demo",
      p_payment_method: String(body.paymentMethod || "upi"), p_transaction_ref: transactionRef,
      p_provider_order_id: null, p_amount_minor: Number(booking.total_price_minor),
    });
    if (confirmError) throw confirmError;
    return NextResponse.json({ success: true, paymentId, transactionRef });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to complete demo payment." }, { status: 500 });
  }
}
