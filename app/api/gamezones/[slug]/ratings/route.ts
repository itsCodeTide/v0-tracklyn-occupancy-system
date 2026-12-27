import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";
import { verifyFirebaseBearerToken } from "@/lib/firebase-admin-auth";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const identity = await verifyFirebaseBearerToken(request);
  if (!identity?.uid || !identity.email) return NextResponse.json({ error: "Sign in with a verified account to rate this game zone." }, { status: 401 });
  let body: { rating?: number; review?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid rating." }, { status: 400 }); }
  if (!Number.isInteger(body.rating) || Number(body.rating) < 1 || Number(body.rating) > 5 || typeof body.review !== "string" || body.review.trim().length > 2000) return NextResponse.json({ error: "Choose a rating from 1 to 5 and keep your review under 2,000 characters." }, { status: 400 });
  const { slug } = await context.params;
  try {
    const client = createServiceClient();
    const { data: venue } = await client.from("venues").select("id").eq("slug", slug).eq("status", "PUBLISHED").eq("approval_status", "APPROVED").maybeSingle();
    if (!venue) return NextResponse.json({ error: "Published game zone not found." }, { status: 404 });
    const { data, error } = await client.from("venue_ratings").upsert({ venue_id: venue.id, firebase_uid: identity.uid, customer_email: identity.email, customer_name: typeof identity.name === "string" ? identity.name.slice(0, 120) : "", rating: body.rating, review: body.review.trim() }, { onConflict: "venue_id,firebase_uid" }).select("id,rating,review,created_at,updated_at").single();
    if (error || !data) return NextResponse.json({ error: "Could not save your rating. Apply the venue ratings migration." }, { status: 503 });
    return NextResponse.json({ rating: data });
  } catch { return NextResponse.json({ error: "Rating service is not configured." }, { status: 503 }); }
}
