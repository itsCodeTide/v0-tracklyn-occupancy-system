import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server-auth";
import { createUserServerClient } from "@/lib/user-server-client";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to view bookings." }, { status: 401 });
  try {
    const client = createUserServerClient(request);
    const [bookingsResult, groupsResult] = await Promise.all([
      client.from("bookings")
      .select("id,reference,starts_at,ends_at,status,payment_status,total_amount_minor,currency,venues(name,city),gaming_stations(name,station_code,category)")
      .eq("customer_id", user.id).is("booking_group_id", null).order("starts_at", { ascending: false }).limit(100),
      client.from("booking_groups")
        .select("id,reference,starts_at,ends_at,status,payment_status,total_amount_minor,bookings(id,gaming_stations(name,station_code,category)),payments(provider_payment_id,provider_order_id,status,captured_at,amount_minor)")
        .eq("customer_id", user.id).order("starts_at", { ascending: false }).limit(100),
    ]);
    if (bookingsResult.error || groupsResult.error) return NextResponse.json({ error: "Could not load saved bookings. Apply the Supabase migrations." }, { status: 503 });
    return NextResponse.json({ bookings: bookingsResult.data ?? [], bookingGroups: groupsResult.data ?? [] });
  } catch {
    return NextResponse.json({ error: "Could not load saved bookings." }, { status: 503 });
  }
}
