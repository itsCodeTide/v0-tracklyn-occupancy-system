import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });

  const [users, venues, bookings, stations, cafes, cafeReservations, payments, firebaseUsers, firebaseAuthEvents] = await Promise.all([
    admin.client.from("profiles").select("id,email,full_name,role,account_status,created_at", { count: "exact" }).order("created_at", { ascending: false }).limit(100),
    admin.client.from("venues").select("id,name,slug,city,status,approval_status,created_at", { count: "exact" }).order("created_at", { ascending: false }).limit(100),
    admin.client.from("bookings").select("id,reference,customer_email_snapshot,status,payment_status,total_amount_minor,starts_at,created_at", { count: "exact" }).order("created_at", { ascending: false }).limit(100),
    admin.client.from("gaming_stations").select("id,venue_id,name,station_code,category,hourly_rate_minor,status,min_duration_minutes,max_duration_minutes,created_at").order("station_code").limit(500),
    admin.client.from("cafes").select("id,name,slug,owner_name,owner_email,contact_phone,city,status,verification_status,created_at").order("created_at", { ascending: false }).limit(200),
    admin.client.from("cafe_reservations").select("id,reference,cafe_id,customer_id,customer_name_snapshot,customer_email_snapshot,starts_at,party_size,status,cafes(name)").order("starts_at", { ascending: false }).limit(200),
    admin.client.from("payments").select("amount_minor", { count: "exact" }).eq("status", "CAPTURED").limit(1000),
    admin.client.from("firebase_user_accounts").select("firebase_uid,email,email_verified,full_name,photo_url,phone,auth_provider,account_status,firebase_created_at,last_sign_in_at,last_seen_at,created_at", { count: "exact" }).order("created_at", { ascending: false }).limit(200),
    admin.client.from("firebase_auth_events").select("id,firebase_uid,event_type,auth_provider,created_at").order("created_at", { ascending: false }).limit(100),
  ]);
  if (users.error || venues.error || bookings.error || stations.error || cafes.error || cafeReservations.error || payments.error || firebaseUsers.error || firebaseAuthEvents.error) {
    return NextResponse.json({ error: "Could not read admin metrics. Confirm the database migration is applied." }, { status: 503 });
  }
  let grossCapturedMinor = (payments.data ?? []).reduce((sum, payment) => sum + Number(payment.amount_minor), 0);
  for (let offset = 1000; offset < (payments.count ?? 0); offset += 1000) {
    const { data, error } = await admin.client.from("payments").select("amount_minor").eq("status", "CAPTURED").range(offset, offset + 999);
    if (error) return NextResponse.json({ error: "Could not read captured payment totals." }, { status: 503 });
    grossCapturedMinor += (data ?? []).reduce((sum, payment) => sum + Number(payment.amount_minor), 0);
  }
  return NextResponse.json({
    users: users.count ?? 0,
    venues: venues.count ?? 0,
    bookings: bookings.count ?? 0,
    capturedPayments: payments.count ?? 0,
    grossCapturedMinor,
    usersList: users.data ?? [],
    firebaseUsers: firebaseUsers.data ?? [],
    firebaseUserCount: firebaseUsers.count ?? 0,
    firebaseAuthEvents: firebaseAuthEvents.data ?? [],
    venuesList: venues.data ?? [],
    bookingsList: bookings.data ?? [],
    stations: stations.data ?? [],
    cafes: cafes.data ?? [],
    cafeReservations: cafeReservations.data ?? [],
  });
}
