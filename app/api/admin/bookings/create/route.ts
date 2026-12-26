import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { customerEmail?: string; stationId?: string; startsAt?: string; endsAt?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const email = body.customerEmail?.trim().toLowerCase() ?? "";
  const start = new Date(body.startsAt ?? "");
  const end = new Date(body.endsAt ?? "");
  if (!email || email.length > 320 || !body.stationId || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return NextResponse.json({ error: "Customer email, seat, and valid start/end times are required." }, { status: 400 });
  }
  const { data: customer, error: customerError } = await admin.client.from("profiles")
    .select("id,email,full_name,account_status").ilike("email", email).maybeSingle();
  if (customerError || !customer || customer.account_status !== "ACTIVE") {
    return NextResponse.json({ error: "No active customer account was found for that email." }, { status: 404 });
  }
  const { data, error } = await admin.client.rpc("admin_create_booking", {
    p_customer_id: customer.id,
    p_station_id: body.stationId,
    p_start: start.toISOString(),
    p_end: end.toISOString(),
  });
  if (error || !data?.[0]) {
    const conflict = error?.code === "23P01";
    return NextResponse.json({ error: conflict ? "That seat is already reserved for this time." : error?.message ?? "Could not create the reservation. Check the migration and venue hours." }, { status: conflict ? 409 : 400 });
  }
  const booking = data[0] as { booking_id: string; booking_reference: string; amount_minor: number };
  const { error: auditError } = await admin.client.from("audit_logs").insert({
    actor_id: admin.userId,
    action: "booking.created_for_customer",
    target_type: "booking",
    target_id: booking.booking_id,
    metadata: { customer_id: customer.id, station_id: body.stationId, amount_minor: booking.amount_minor, payment_status: "PENDING" },
  });
  if (auditError) return NextResponse.json({ error: "Booking was created, but its audit record failed." }, { status: 500 });
  try { await writeAdminEvent(admin.client, admin.userId, "booking.created_for_customer", booking.booking_id, { customerId: customer.id, stationId: body.stationId, paymentStatus: "PENDING" }); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Could not record booking event." }, { status: 500 }); }
  return NextResponse.json({ booking, customer: { email: customer.email, fullName: customer.full_name }, paymentStatus: "PENDING" }, { status: 201 });
}
