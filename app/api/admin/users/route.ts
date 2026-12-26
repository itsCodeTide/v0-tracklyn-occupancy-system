import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

const roles = ["CUSTOMER", "VENUE_OWNER", "VENUE_STAFF", "SUPER_ADMIN"] as const;
const statuses = ["ACTIVE", "SUSPENDED", "DELETED"] as const;

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const { data, error } = await admin.client
    .from("profiles")
    .select("id,email,full_name,role,account_status,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: "Could not load users." }, { status: 503 });
  return NextResponse.json({ users: data });
}

export async function PATCH(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { userId?: string; role?: string; accountStatus?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!body.userId || (body.role && !roles.includes(body.role as typeof roles[number])) ||
      (body.accountStatus && !statuses.includes(body.accountStatus as typeof statuses[number]))) {
    return NextResponse.json({ error: "User ID, role, or account status is invalid." }, { status: 400 });
  }
  if (body.userId === admin.userId && (body.role !== undefined || body.accountStatus === "SUSPENDED" || body.accountStatus === "DELETED")) {
    return NextResponse.json({ error: "You cannot change your own admin role or suspend your own account." }, { status: 400 });
  }
  const values = {
    ...(body.role ? { role: body.role } : {}),
    ...(body.accountStatus ? { account_status: body.accountStatus } : {}),
  };
  if (Object.keys(values).length === 0) return NextResponse.json({ error: "Provide a role or account status to update." }, { status: 400 });
  const { data: user, error } = await admin.client.from("profiles").update(values).eq("id", body.userId)
    .select("id,email,full_name,role,account_status").maybeSingle();
  if (error || !user) return NextResponse.json({ error: "User update failed or the user was not found." }, { status: 404 });
  const { error: auditError } = await admin.client.from("audit_logs").insert({
    actor_id: admin.userId,
    action: body.role ? "user.role_updated" : "user.status_updated",
    target_type: "profile",
    target_id: user.id,
    metadata: values,
  });
  if (auditError) return NextResponse.json({ error: "User changed, but the audit record failed. Review database permissions." }, { status: 500 });
  try { await writeAdminEvent(admin.client, admin.userId, body.role ? "user.role_updated" : "user.status_updated", user.id, values); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Could not record user event." }, { status: 500 }); }
  return NextResponse.json({ user });
}
