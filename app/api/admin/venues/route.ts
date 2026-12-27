import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const { data, error } = await admin.client
    .from("venues")
    .select("id,name,slug,city,status,approval_status,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: "Could not load venues." }, { status: 503 });
  return NextResponse.json({ venues: data });
}

export async function PATCH(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { venueId?: string; decision?: string; reason?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!body.venueId || !["approve", "reject", "suspend", "restore"].includes(body.decision ?? "")) {
    return NextResponse.json({ error: "Venue ID and a valid decision are required." }, { status: 400 });
  }

  const values = body.decision === "approve"
    ? { approval_status: "APPROVED", status: "PUBLISHED" }
    : body.decision === "reject"
      ? { approval_status: "REJECTED", status: "DRAFT" }
      : body.decision === "suspend"
        ? { status: "SUSPENDED" }
        : { status: "PENDING_APPROVAL" };
  const { data: venue, error } = await admin.client.from("venues").update(values).eq("id", body.venueId).select("id,name,status,approval_status,organization_id").maybeSingle();
  if (error || !venue) return NextResponse.json({ error: "Venue update failed or the venue was not found." }, { status: 404 });

  const { error: auditError } = await admin.client.from("audit_logs").insert({
    actor_id: admin.userId,
    organization_id: venue.organization_id,
    action: `venue.${body.decision}`,
    target_type: "venue",
    target_id: venue.id,
    metadata: { reason: (body.reason ?? "").slice(0, 500) },
  });
  if (auditError) return NextResponse.json({ error: "Venue changed, but the audit record failed. Review database permissions." }, { status: 500 });
  try {
    await writeAdminEvent(admin.client, admin.userId, `venue.${body.decision}`, venue.id, { venueName: venue.name, ...values });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not record venue event." }, { status: 500 });
  }
  return NextResponse.json({ venue });
}

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { name?: string; slug?: string; city?: string; address?: string; timezone?: string; contactEmail?: string; contactPhone?: string; opensAt?: string; closesAt?: string; closedWeekdays?: number[]; gameTitles?: string; amenities?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const name = body.name?.trim() ?? "";
  const slug = (body.slug?.trim() || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const city = body.city?.trim() ?? "";
  const address = body.address?.trim() ?? "";
  const timezone = body.timezone?.trim() || "Asia/Kolkata";
  const opensAt = body.opensAt ?? "";
  const closesAt = body.closesAt ?? "";
  const gameTitles = [...new Set((body.gameTitles ?? "").split(",").map((value) => value.trim()).filter(Boolean))].slice(0, 40);
  const amenities = [...new Set((body.amenities ?? "").split(",").map((value) => value.trim()).filter(Boolean))].slice(0, 40);
  if (name.length < 2 || name.length > 160 || !slug || slug.length > 160 || city.length > 120 || address.length > 300 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(opensAt) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(closesAt) || closesAt <= opensAt || (body.closedWeekdays ?? []).some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
    return NextResponse.json({ error: "Check the venue name, city, address, and slug." }, { status: 400 });
  }
  let timezoneValid = true;
  try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { timezoneValid = false; }
  if (!timezoneValid) return NextResponse.json({ error: "Use a valid IANA timezone, such as Asia/Kolkata." }, { status: 400 });

  const organizationSlug = `${slug}-org`;
  const { data: organization, error: organizationError } = await admin.client.from("organizations")
    .insert({ name, slug: organizationSlug, created_by: admin.userId }).select("id").single();
  if (organizationError || !organization) {
    return NextResponse.json({ error: "Could not register this game zone. Its organization slug may already exist." }, { status: 409 });
  }
  await admin.client.from("organization_members").insert({ organization_id: organization.id, user_id: admin.userId, role: "OWNER", status: "ACTIVE" });
  const { data: venue, error } = await admin.client.from("venues").insert({
    organization_id: organization.id,
    name,
    slug,
    city,
    address_line: address,
    timezone,
    contact_email: body.contactEmail?.trim() || null,
    contact_phone: body.contactPhone?.trim() || null,
    // A super admin is registering a venue on behalf of the platform, so it
    // can be listed immediately. It still has no reservable capacity until
    // actual stations are added.
    status: "PUBLISHED",
    approval_status: "APPROVED",
    game_titles: gameTitles,
  }).select("id,name,slug,city,status,approval_status,organization_id").single();
  if (error || !venue) return NextResponse.json({ error: "Organization was created, but the game zone could not be saved. Check its unique slug." }, { status: 409 });
  const closed = new Set(body.closedWeekdays ?? []);
  const { error: hoursError } = await admin.client.from("venue_operating_hours").insert(Array.from({ length: 7 }, (_, weekday) => closed.has(weekday)
    ? { venue_id: venue.id, weekday, is_closed: true, opens_at: null, closes_at: null }
    : { venue_id: venue.id, weekday, is_closed: false, opens_at: opensAt, closes_at: closesAt }));
  if (hoursError) return NextResponse.json({ error: "Game zone was registered, but its opening hours could not be saved. Check the database migration." }, { status: 503 });
  if (amenities.length) {
    const { error: facilitiesError } = await admin.client.from("venue_facilities").insert(amenities.map((facility) => ({ venue_id: venue.id, facility })));
    if (facilitiesError) return NextResponse.json({ error: "Game zone was saved, but amenities could not be saved." }, { status: 503 });
  }
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, organization_id: organization.id, action: "venue.registered", target_type: "venue", target_id: venue.id, metadata: { slug } });
  try { await writeAdminEvent(admin.client, admin.userId, "venue.registered", venue.id, { slug, city }); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Could not record venue event." }, { status: 500 }); }
  return NextResponse.json({ venue }, { status: 201 });
}
