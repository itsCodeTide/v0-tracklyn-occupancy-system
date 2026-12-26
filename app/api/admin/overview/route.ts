import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });

  const [users, venues, bookings] = await Promise.all([
    admin.client.from("profiles").select("id", { count: "exact", head: true }),
    admin.client.from("venues").select("id", { count: "exact", head: true }),
    admin.client.from("bookings").select("id", { count: "exact", head: true }),
  ]);
  if (users.error || venues.error || bookings.error) {
    return NextResponse.json({ error: "Could not read admin metrics. Confirm the database migration is applied." }, { status: 503 });
  }

  let capturedPayments = 0;
  let grossCapturedMinor = 0;
  for (let offset = 0; ; offset += 1000) {
    const { data, count, error } = await admin.client.from("payments")
      .select("amount_minor", { count: "exact" }).eq("status", "CAPTURED").range(offset, offset + 999);
    if (error) return NextResponse.json({ error: "Could not read captured payment totals." }, { status: 503 });
    if (offset === 0) capturedPayments = count ?? 0;
    for (const payment of data ?? []) grossCapturedMinor += Number(payment.amount_minor);
    if (!data || data.length < 1000) break;
  }
  return NextResponse.json({
    users: users.count ?? 0,
    venues: venues.count ?? 0,
    bookings: bookings.count ?? 0,
    capturedPayments,
    grossCapturedMinor,
  });
}
