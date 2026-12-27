import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const { data, error } = await admin.client.from("events").select("*").order("starts_at").limit(200);
  if (error) return NextResponse.json({ error: "Could not load events. Apply the events migration." }, { status: 503 });
  return NextResponse.json({ events: data ?? [] });
}

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid event details." }, { status: 400 }); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const slug = (typeof body.slug === "string" && body.slug.trim() ? body.slug : title).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const startsAt = new Date(String(body.startsAt ?? ""));
  const priceMinor = Number(body.priceMinor ?? 0);
  const totalSeats = Number(body.totalSeats);
  const category = typeof body.category === "string" ? body.category.trim() : "";
  if (title.length < 3 || title.length > 160 || !slug || slug.length > 160 || category.length < 2 || category.length > 80 || Number.isNaN(startsAt.getTime()) || !Number.isSafeInteger(priceMinor) || priceMinor < 0 || !Number.isInteger(totalSeats) || totalSeats < 1 || totalSeats > 100000) {
    return NextResponse.json({ error: "Check the event title, category, start time, price, and capacity." }, { status: 400 });
  }
  const status = body.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  const row = {
    title, slug, category, starts_at: startsAt.toISOString(), price_minor: priceMinor, total_seats: totalSeats, status,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 5000) : "",
    location: typeof body.location === "string" ? body.location.trim().slice(0, 300) : "",
    image_url: typeof body.imageUrl === "string" && body.imageUrl.startsWith("https://") ? body.imageUrl : null,
    featured: body.featured === true, created_by: admin.userId,
  };
  const { data, error } = await admin.client.from("events").insert(row).select("*").single();
  if (error || !data) return NextResponse.json({ error: "Could not save event. Check that its slug is unique and the migration is applied." }, { status: 409 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: `event.${status.toLowerCase()}`, target_type: "event", target_id: data.id, metadata: { slug } });
  try { await writeAdminEvent(admin.client, admin.userId, `event.${status.toLowerCase()}`, data.id, { slug }); }
  catch { return NextResponse.json({ error: "Event saved, but the integration event could not be queued." }, { status: 503 }); }
  return NextResponse.json({ event: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { eventId?: string; status?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid event action." }, { status: 400 }); }
  if (!body.eventId || !["PUBLISHED", "DRAFT", "CANCELLED", "COMPLETED"].includes(body.status ?? "")) return NextResponse.json({ error: "Choose an event and valid status." }, { status: 400 });
  const { data, error } = await admin.client.from("events").update({ status: body.status }).eq("id", body.eventId).select("id,slug,status").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Event update failed." }, { status: 404 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: `event.${data.status.toLowerCase()}`, target_type: "event", target_id: data.id, metadata: { slug: data.slug } });
  return NextResponse.json({ event: data });
}
