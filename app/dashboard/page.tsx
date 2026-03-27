import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { DashboardClient } from "./dashboard-client"

export default async function DashboardPage() {
  // Check if user has authentication token
  const cookieStore = await cookies()
  const userId = cookieStore.get("sb-user-id")?.value
  
  if (!userId) {
    console.log("[v0] No user ID found in cookies, redirecting to login")
    redirect("/auth/login")
  }

  console.log("[v0] Dashboard loaded for user:", userId)

  // For now, load dashboard with empty data
  // In a production app, you would fetch data from the API using the access token
  return (
    <DashboardClient
      initialProfile={null}
      initialStations={[]}
      initialSeats={[]}
      userId={userId}
    />
  )
}
