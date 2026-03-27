import { NextResponse } from "next/server"

export async function POST() {
  try {
    const response = NextResponse.json({ success: true, redirectUrl: "/auth/login" })
    
    // Clear all auth cookies
    response.cookies.delete("sb-access-token")
    response.cookies.delete("sb-refresh-token")
    response.cookies.delete("sb-user-id")
    
    console.log("[v0] User logged out successfully")
    
    return response
  } catch (error) {
    console.error("[v0] Logout error:", error)
    return NextResponse.json(
      { error: "Logout failed" },
      { status: 500 }
    )
  }
}
