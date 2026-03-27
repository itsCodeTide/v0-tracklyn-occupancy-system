"use server"

import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

function getErrorMessage(error: any): string {
  if (!error) return "An unknown error occurred"

  const errorMessage = error.message?.toLowerCase() || ""

  // Detect Supabase connectivity issues
  if (
    errorMessage.includes("failed to fetch") ||
    errorMessage.includes("521") ||
    errorMessage.includes("web server is down")
  ) {
    return "Supabase service is temporarily unavailable. Please try again in a few moments."
  }

  if (errorMessage.includes("invalid login credentials")) {
    return "Invalid email or password"
  }

  if (errorMessage.includes("email not confirmed")) {
    return "Please confirm your email address before signing in"
  }

  if (errorMessage.includes("user already registered")) {
    return "An account with this email already exists"
  }

  return error.message || "An error occurred. Please try again."
}

export async function signUp(formData: { name: string; email: string; password: string }) {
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
}

export async function signIn(formData: { email: string; password: string }) {
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: formData.email,
    password: formData.password,
  })

  if (error) {
    return { error: getErrorMessage(error) }
  }

  redirect("/dashboard")
}

export async function signOut() {
  const supabase = await createClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    return { error: getErrorMessage(error) }
  }

  redirect("/auth/login")
}
