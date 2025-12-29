import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { DashboardClient } from "./dashboard-client"

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    redirect("/auth/login")
  }

  // Fetch profile
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()

  const { data: stations } = await supabase.from("game_stations").select("*").eq("is_active", true).order("name")

  // Fetch seats for all stations
  const { data: seats } = await supabase.from("seats").select("*")

  return (
    <DashboardClient
      initialProfile={profile}
      initialStations={stations || []}
      initialSeats={seats || []}
      userId={user.id}
    />
  )
}
