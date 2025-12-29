import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { AdminClient } from "./admin-client"

export default async function AdminPage() {
  const supabase = await createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    redirect("/auth/login")
  }

  // Fetch profile and check admin role
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()

  if (!profile || profile.role !== "admin") {
    redirect("/dashboard")
  }

  // Fetch occupancy
  const { data: occupancy } = await supabase.from("occupancy").select("*").single()

  // Fetch checked-in users
  const { data: checkedInUsers } = await supabase.from("profiles").select("*").eq("checked_in", true)

  return <AdminClient profile={profile} initialOccupancy={occupancy} initialCheckedInUsers={checkedInUsers || []} />
}
