import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const diagnostics = {
    timestamp: new Date().toISOString(),
    environment: {
      nodeEnv: process.env.NODE_ENV,
      hasSupabaseUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
      hasSupabaseKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      supabaseUrlLength: process.env.NEXT_PUBLIC_SUPABASE_URL?.length || 0,
      supabaseKeyLength: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.length || 0,
    },
    supabaseCheck: {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL ? "Set (hidden)" : "NOT SET",
      key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? "Set (hidden)" : "NOT SET",
    },
  }

  return NextResponse.json(diagnostics)
}
