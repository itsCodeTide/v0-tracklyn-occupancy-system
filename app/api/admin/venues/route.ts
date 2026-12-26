import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";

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
  return NextResponse.json({ venue });
}
