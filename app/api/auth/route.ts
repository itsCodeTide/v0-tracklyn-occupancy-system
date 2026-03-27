import { NextRequest, NextResponse } from "next/server"
import { createClient as createServerClient } from "@supabase/supabase-js"
import { devSignUp, devSignIn, initializeDevUsers } from "@/lib/dev-auth"

// Initialize dev users on first load
if (process.env.NODE_ENV !== "production") {
  initializeDevUsers()
}

// Initialize Supabase with service role for auth operations
function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Supabase configuration missing")
  }

  return createServerClient(supabaseUrl, supabaseServiceKey)
}

export async function POST(request: NextRequest) {
  try {
    // Parse request body safely
    let body
    try {
      body = await request.json()
    } catch (parseErr) {
      console.error("[v0] Failed to parse request body:", parseErr)
      return NextResponse.json(
        { error: "Invalid request format" },
        { status: 400 }
      )
    }

    const { action, email, password, name } = body

    console.log("[v0] Auth API called with action:", action, "email:", email)

    let supabase
    try {
      supabase = getSupabaseClient()
    } catch (err) {
      console.error("[v0] Supabase configuration error:", err)
      return NextResponse.json(
        { error: "Authentication service not configured" },
        { status: 500 }
      )
    }

    if (action === "signup") {
      let error: any = null

      // Try Supabase first
      try {
        console.log("[v0] Calling Supabase signUp")
        const result = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name },
            emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/auth/callback`,
          },
        })
        error = result.error
      } catch (supabaseErr) {
        console.error("[v0] Supabase signup failed, trying fallback:", supabaseErr)
        
        // Use fallback dev auth
        const devResult = devSignUp(email, password, name)
        if (devResult.error) {
          error = { message: devResult.error }
        }
      }

      if (error) {
        console.error("[v0] Signup error:", error.message)
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      console.log("[v0] Signup successful")
      return NextResponse.json({ success: true, message: "Account created successfully. You can now sign in." })
    }

    if (action === "signin") {
      let data: any = null
      let error: any = null

      // Try Supabase first
      try {
        console.log("[v0] Calling Supabase signInWithPassword")
        const result = await supabase.auth.signInWithPassword({ email, password })
        data = result.data
        error = result.error
      } catch (supabaseErr) {
        console.error("[v0] Supabase signin failed, trying fallback:", supabaseErr)
        
        // Use fallback dev auth
        const devResult = devSignIn(email, password)
        if (devResult.error) {
          error = { message: devResult.error }
        } else {
          data = {
            user: devResult.user,
            session: devResult.session
          }
        }
      }

      if (error) {
        console.error("[v0] Signin error:", error.message)
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      console.log("[v0] Signin successful, setting cookies")

      // Set auth cookies
      if (data?.session) {
        const response = NextResponse.json({ 
          success: true, 
          redirectUrl: "/dashboard",
          user: {
            id: data.user.id,
            email: data.user.email,
          }
        })
        response.cookies.set("sb-access-token", data.session.access_token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 7,
        })
        response.cookies.set("sb-refresh-token", data.session.refresh_token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        })
        response.cookies.set("sb-user-id", data.user.id, {
          httpOnly: false,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 7,
        })
        return response
      }

      return NextResponse.json({ error: "Authentication failed - no session" }, { status: 400 })
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 })
  } catch (error) {
    console.error("[v0] Auth API catch-all error:", error)
    
    const errMsg = error instanceof Error ? error.message : "Internal server error"
    
    // Always return JSON in error responses
    try {
      // Handle network errors specifically
      if (errMsg.includes("ENOTFOUND") || errMsg.includes("fetch failed")) {
        console.error("[v0] Network error detected")
        return NextResponse.json(
          { error: "Network error: Unable to connect to authentication service" },
          { status: 503 }
        )
      }
      
      return NextResponse.json(
        { error: errMsg },
        { status: 500 }
      )
    } catch (responseErr) {
      console.error("[v0] Failed to create JSON response:", responseErr)
      // Return plain text as last resort
      return new NextResponse("Internal server error", { status: 500 })
    }
  }
}
