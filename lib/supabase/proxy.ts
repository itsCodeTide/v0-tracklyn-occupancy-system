import { NextResponse, type NextRequest } from "next/server"

export async function updateSession(request: NextRequest) {
  // Check if user has auth tokens in cookies
  const accessToken = request.cookies.get("sb-access-token")?.value
  const isAuthPath = request.nextUrl.pathname.startsWith("/auth/")
  const isDashboardPath = request.nextUrl.pathname.startsWith("/dashboard")
  const isAdminPath = request.nextUrl.pathname.startsWith("/admin")

  // If accessing dashboard/admin without auth token, redirect to login
  if ((isDashboardPath || isAdminPath) && !accessToken) {
    console.log("[v0] No access token found, redirecting to login")
    const url = request.nextUrl.clone()
    url.pathname = "/auth/login"
    return NextResponse.redirect(url)
  }

  // If authenticated user tries to access auth pages, redirect to dashboard
  if (isAuthPath && accessToken) {
    console.log("[v0] Authenticated user accessing auth page, redirecting to dashboard")
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    return NextResponse.redirect(url)
  }

  // Allow the request to proceed
  return NextResponse.next({
    request,
  })
}
