"use server"

import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { devSignUp, devSignIn, initializeDevUsers } from "@/lib/dev-auth"

// Initialize dev users
initializeDevUsers()

export async function signUp(formData: { name: string; email: string; password: string }) {
  try {
    console.log("[v0] Signup: Creating account for", formData.email)

    const result = devSignUp(formData.email, formData.password, formData.name)

    if (result.error) {
      console.error("[v0] Signup error:", result.error)
      return { error: result.error }
    }

    console.log("[v0] Signup successful")
    redirect("/auth/signup-success")
  } catch (err) {
    console.error("[v0] Signup exception:", err)
    return { error: "An error occurred during signup" }
  }
}

export async function signIn(formData: { email: string; password: string }) {
  try {
    console.log("[v0] SignIn: Authenticating", formData.email)

    const result = devSignIn(formData.email, formData.password)

    if (result.error) {
      console.error("[v0] SignIn error:", result.error)
      return { error: result.error }
    }

    // Set authentication cookies
    const cookieStore = await cookies()
    
    cookieStore.set("sb-access-token", result.session.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    })

    cookieStore.set("sb-user-id", result.user.id, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    })

    console.log("[v0] SignIn successful, redirecting to dashboard")
    redirect("/dashboard")
  } catch (err) {
    console.error("[v0] SignIn exception:", err)
    return { error: "An error occurred during login" }
  }
}

export async function signOut() {
  try {
    console.log("[v0] SignOut: Clearing session")
    
    const cookieStore = await cookies()
    cookieStore.delete("sb-access-token")
    cookieStore.delete("sb-user-id")

    console.log("[v0] SignOut successful, redirecting to login")
    redirect("/auth/login")
  } catch (err) {
    console.error("[v0] SignOut exception:", err)
    redirect("/auth/login")
  }
}
