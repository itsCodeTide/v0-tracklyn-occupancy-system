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
    const supabase = await createClient()

    const { error } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: {
        data: {
          name: formData.name,
        },
        emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/auth/callback?next=/dashboard`,
      },
    })

    if (error) {
      return { error: getErrorMessage(error) }
    }

    redirect("/auth/signup-success")
  } catch (err) {
    console.error("[v0] Signup exception in action:", err)
    const errorMsg = getErrorMessage(err)
    return { error: errorMsg }
  }
}

export async function signIn(formData: { email: string; password: string }) {
  try {
    const supabase = await createClient()

    const { error } = await supabase.auth.signInWithPassword({
      email: formData.email,
      password: formData.password,
    })

    if (error) {
      return { error: getErrorMessage(error) }
    }

    redirect("/dashboard")
  } catch (err) {
    console.error("[v0] SignIn exception in action:", err)
    const errorMsg = getErrorMessage(err)
    return { error: errorMsg }
  }
}

export async function signOut() {
  try {
    const supabase = await createClient()

    const { error } = await supabase.auth.signOut()

    if (error) {
      return { error: getErrorMessage(error) }
    }

    redirect("/auth/login")
  } catch (err) {
    console.error("[v0] SignOut exception in action:", err)
    // Even if signOut fails, redirect to login
    redirect("/auth/login")
  }
}
