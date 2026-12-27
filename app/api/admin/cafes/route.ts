import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const { data, error } = await admin.client.from("cafes")
    .select("id,name,slug,owner_name,owner_email,contact_phone,address_line,city,verification_status,status,created_at")
    .order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Could not load cafes. Apply the cafe migration." }, { status: 503 });
  return NextResponse.json({ cafes: data });
}

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { name?: string; slug?: string; ownerName?: string; ownerEmail?: string; phone?: string; address?: string; city?: string; description?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const name = body.name?.trim() ?? "";
  const slug = (body.slug?.trim() || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const ownerName = body.ownerName?.trim() ?? "";
  const ownerEmail = body.ownerEmail?.trim().toLowerCase() ?? "";
  if (name.length < 2 || name.length > 160 || !slug || slug.length > 160 || ownerName.length < 2 || ownerName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail) || ownerEmail.length > 320 || (body.phone?.length ?? 0) > 32 || (body.address?.length ?? 0) > 300 || (body.city?.length ?? 0) > 120 || (body.description?.length ?? 0) > 5000) {
    return NextResponse.json({ error: "Enter valid cafe and owner contact details." }, { status: 400 });
  }
  const { data: cafe, error } = await admin.client.from("cafes").insert({
    name, slug, owner_name: ownerName, owner_email: ownerEmail,
    contact_phone: body.phone?.trim() || null, address_line: body.address?.trim() || "",
    city: body.city?.trim() || "", description: body.description?.trim() || "",
    verification_status: "PENDING", status: "DRAFT", created_by: admin.userId,
  }).select("id,name,slug,owner_name,owner_email,contact_phone,address_line,city,verification_status,status,created_at").single();
  if (error || !cafe) return NextResponse.json({ error: "Could not register cafe. The cafe slug may already be in use." }, { status: 409 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: "cafe.registered", target_type: "cafe", target_id: cafe.id, metadata: { slug, owner_email: ownerEmail } });
  try { await writeAdminEvent(admin.client, admin.userId, "cafe.registered", cafe.id, { slug, ownerEmail }); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Cafe saved, but integration event failed." }, { status: 503 }); }
  return NextResponse.json({ cafe }, { status: 201 });
}

export async function PATCH(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { cafeId?: string; decision?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!body.cafeId || !["verify", "reject", "suspend", "reopen"].includes(body.decision ?? "")) return NextResponse.json({ error: "Cafe and verification action are required." }, { status: 400 });
  const values = body.decision === "verify"
    ? { verification_status: "VERIFIED", status: "PUBLISHED", verified_by: admin.userId, verified_at: new Date().toISOString() }
    : body.decision === "reject"
      ? { verification_status: "REJECTED", status: "DRAFT", verified_by: null, verified_at: null }
      : body.decision === "suspend"
        ? { verification_status: "SUSPENDED", status: "DRAFT" }
        : { verification_status: "PENDING", status: "DRAFT", verified_by: null, verified_at: null };
  const { data: cafe, error } = await admin.client.from("cafes").update(values).eq("id", body.cafeId)
    .select("id,name,slug,owner_name,owner_email,verification_status,status,verified_at").maybeSingle();
  if (error || !cafe) return NextResponse.json({ error: "Cafe verification update failed." }, { status: 404 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: `cafe.${body.decision}`, target_type: "cafe", target_id: cafe.id, metadata: { verification_status: cafe.verification_status } });
  try { await writeAdminEvent(admin.client, admin.userId, `cafe.${body.decision}`, cafe.id, { verificationStatus: cafe.verification_status }); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Cafe updated, but integration event failed." }, { status: 503 }); }
  return NextResponse.json({ cafe });
}
