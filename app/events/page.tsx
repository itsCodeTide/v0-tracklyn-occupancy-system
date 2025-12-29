import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { EventsClient } from "./events-client"

export default async function EventsPage() {
  const supabase = await createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    redirect("/auth/login")
  }

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()

  const { data: events } = await supabase
    .from("events")
    .select("*")
    .eq("is_active", true)
    .gte("event_date", new Date().toISOString().split("T")[0])
    .order("event_date", { ascending: true })

  return <EventsClient initialProfile={profile} initialEvents={events || []} />
}
