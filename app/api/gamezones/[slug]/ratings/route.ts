import { NextResponse } from "next/server";
import { createServiceClient, getBearerToken } from "@/lib/server-auth";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const token = getBearerToken(request);
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return NextResponse.json({ error: "Sign in with your Supabase account to rate this game zone." }, { status: 401 });
  const authClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  const identity = authData.user;
  if (authError || !identity?.email) return NextResponse.json({ error: "Your Supabase session is invalid or expired." }, { status: 401 });
  let body: { rating?: number; review?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid rating." }, { status: 400 }); }
  if (!Number.isInteger(body.rating) || Number(body.rating) < 1 || Number(body.rating) > 5 || typeof body.review !== "string" || body.review.trim().length > 2000) return NextResponse.json({ error: "Choose a rating from 1 to 5 and keep your review under 2,000 characters." }, { status: 400 });
  const { slug } = await context.params;
  try {
    const client = createServiceClient();
    const { data: venue } = await client.from("venues").select("id").eq("slug", slug).eq("status", "PUBLISHED").eq("approval_status", "APPROVED").maybeSingle();
    if (!venue) return NextResponse.json({ error: "Published game zone not found." }, { status: 404 });
    const { data, error } = await client.from("venue_ratings").upsert({ venue_id: venue.id, user_id: identity.id, customer_email: identity.email, customer_name: typeof identity.user_metadata.full_name === "string" ? identity.user_metadata.full_name.slice(0, 120) : "", rating: body.rating, review: body.review.trim() }, { onConflict: "venue_id,user_id" }).select("id,rating,review,created_at,updated_at").single();
    if (error || !data) return NextResponse.json({ error: "Could not save your rating. Apply the venue ratings migration." }, { status: 503 });
    return NextResponse.json({ rating: data });
  } catch { return NextResponse.json({ error: "Rating service is not configured." }, { status: 503 }); }
}
