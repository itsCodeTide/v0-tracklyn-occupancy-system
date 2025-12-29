import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { BookingsClient } from "./bookings-client"

export default async function BookingsPage() {
  const supabase = await createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    redirect("/auth/login")
  }

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()

  const { data: bookings } = await supabase
    .from("bookings")
    .select(
      `
      *,
      station:game_stations(*),
      seat:seats(*)
    `,
    )
    .eq("user_id", user.id)
    .order("booking_date", { ascending: false })

  return <BookingsClient initialProfile={profile} initialBookings={bookings || []} userId={user.id} />
}
