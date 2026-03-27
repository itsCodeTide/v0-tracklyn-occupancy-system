"use server"

import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

function getErrorMessage(error: any): string {
  if (!error) return "An unknown error occurred"

  const errorMessage = error.message?.toLowerCase() || ""
  const errorString = JSON.stringify(error).toLowerCase()

  console.error("[v0] Auth error details:", { error, errorMessage })

  // Detect Supabase connectivity issues
  if (
    errorMessage.includes("failed to fetch") ||
    errorMessage.includes("enotfound") ||
    errorMessage.includes("521") ||
    errorMessage.includes("web server is down") ||
    errorString.includes("enotfound")
  ) {
    return "Unable to connect to the authentication service. Please check your internet connection and try again."
  }

  if (errorMessage.includes("invalid login credentials") || errorMessage.includes("invalid_grant")) {
    return "Invalid email or password"
  }

  if (errorMessage.includes("email not confirmed")) {
    return "Please confirm your email address before signing in"
  }

  if (errorMessage.includes("user already registered")) {
    return "An account with this email already exists"
  }

  if (errorMessage.includes("invalid_request_uri")) {
    return "Invalid redirect URL. Please check your configuration."
  }

  return error.message || "An error occurred. Please try again."
}

export async function signUp(formData: { name: string; email: string; password: string }) {
  try {
    console.log("[v0] Starting signup process for:", formData.email)
    
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    console.log("[v0] Using app URL:", appUrl)

    const response = await fetch(`${appUrl}/api/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signup",
        email: formData.email,
        password: formData.password,
        name: formData.name,
      }),
    })

    console.log("[v0] Signup API response status:", response.status)

    // First get the text to see what we're dealing with
    const responseText = await response.text()
    
    // Try to parse as JSON
    let result
    try {
      result = JSON.parse(responseText)
    } catch (parseErr) {
      console.error("[v0] Failed to parse response as JSON. Text:", responseText.substring(0, 500))
      return { error: "Authentication service error - invalid response" }
    }

    if (!response.ok || result.error) {
      console.error("[v0] Signup API error:", result.error)
      return { error: result.error || "Signup failed" }
    }

    console.log("[v0] Signup successful, redirecting to success page")
    redirect("/auth/signup-success")
  } catch (err) {
    console.error("[v0] Signup exception in action:", err)
    const errorMsg = getErrorMessage(err)
    return { error: errorMsg }
  }
}

export async function signIn(formData: { email: string; password: string }) {
  try {
    console.log("[v0] Starting signin process for:", formData.email)
    
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    console.log("[v0] Using app URL:", appUrl)

    const response = await fetch(`${appUrl}/api/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signin",
        email: formData.email,
        password: formData.password,
      }),
    })

    console.log("[v0] Signin API response status:", response.status)

    // First get the text to see what we're dealing with
    const responseText = await response.text()
    
    // Try to parse as JSON
    let result
    try {
      result = JSON.parse(responseText)
    } catch (parseErr) {
      console.error("[v0] Failed to parse response as JSON. Text:", responseText.substring(0, 500))
      return { error: "Authentication service error - invalid response" }
    }

    if (!response.ok || result.error) {
      console.error("[v0] Signin API error:", result.error)
      return { error: result.error || "Invalid email or password" }
    }

    // Get the session and store it
    if (result.redirectUrl) {
      console.log("[v0] Signin successful, redirecting to dashboard")
      redirect(result.redirectUrl)
    }

    return { error: "Login failed - no redirect URL" }
  } catch (err) {
    console.error("[v0] SignIn exception in action:", err)
    const errorMsg = getErrorMessage(err)
    return { error: errorMsg }
  }
}

export async function signOut() {
  try {
    console.log("[v0] Starting sign out process")
    
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    const response = await fetch(`${appUrl}/api/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })

    console.log("[v0] Logout API response status:", response.status)

    // Check if response is JSON before parsing
    const contentType = response.headers.get("content-type")
    if (contentType?.includes("application/json")) {
      try {
        const result = await response.json()
        if (!response.ok || result.error) {
          console.error("[v0] Logout API error:", result.error)
        }
      } catch (parseErr) {
        console.error("[v0] Failed to parse logout response:", parseErr)
      }
    }

    // Always redirect to login regardless of API response
    console.log("[v0] Sign out successful, redirecting to login")
    redirect("/auth/login")
  } catch (err) {
    console.error("[v0] SignOut exception in action:", err)
    // Even if signOut fails, redirect to login
    redirect("/auth/login")
  }
}
