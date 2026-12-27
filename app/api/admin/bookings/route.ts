import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const { data, error } = await admin.client
    .from("bookings")
    .select("id,reference,customer_email_snapshot,status,payment_status,total_amount_minor,starts_at,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: "Could not load bookings." }, { status: 503 });
  return NextResponse.json({ bookings: data });
}
