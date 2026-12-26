import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const { data, error } = await admin.client.from("cafe_reservations")
    .select("id,reference,cafe_id,customer_id,customer_name_snapshot,customer_email_snapshot,starts_at,party_size,status,cafes(name)")
    .order("starts_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Could not load cafe reservations." }, { status: 503 });
  return NextResponse.json({ reservations: data });
}

export async function PATCH(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { reservationId?: string; status?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!body.reservationId || !["CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"].includes(body.status ?? "")) return NextResponse.json({ error: "Reservation and valid status are required." }, { status: 400 });
  const { data: reservation, error } = await admin.client.from("cafe_reservations").update({ status: body.status })
    .eq("id", body.reservationId).select("id,cafe_id,customer_id,status").maybeSingle();
  if (error || !reservation) return NextResponse.json({ error: "Cafe reservation update failed." }, { status: 404 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: "cafe.reservation_updated", target_type: "cafe_reservation", target_id: reservation.id, metadata: { status: body.status } });
  try { await writeAdminEvent(admin.client, admin.userId, "cafe.reservation_updated", reservation.id, { status: body.status, cafeId: reservation.cafe_id }); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Reservation updated, but integration event failed." }, { status: 503 }); }
  return NextResponse.json({ reservation });
}
