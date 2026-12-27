import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

const roles = ["CUSTOMER", "VENUE_OWNER", "VENUE_STAFF", "SUPER_ADMIN"] as const;

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { email?: string; fullName?: string; role?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const email = body.email?.trim().toLowerCase() ?? "";
  const fullName = body.fullName?.trim() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320 || fullName.length < 2 || fullName.length > 120 || !roles.includes(body.role as typeof roles[number])) {
    return NextResponse.json({ error: "Enter a valid email, name, and access role." }, { status: 400 });
  }
  const appOrigin = new URL(request.url).origin;
  const redirectTo = new URL("/auth/callback?next=%2Fdashboard", appOrigin).toString();
  const { data, error } = await admin.client.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo,
  });
  if (error || !data.user) return NextResponse.json({ error: error?.message ?? "Could not send the invitation." }, { status: 409 });

  const { data: profile, error: profileError } = await admin.client.from("profiles").update({ full_name: fullName, role: body.role })
    .eq("id", data.user.id).select("id,email,full_name,role,account_status").maybeSingle();
  if (profileError || !profile) return NextResponse.json({ error: "Invitation was sent, but the profile role could not be saved. Retry from user management after the profile is created." }, { status: 503 });
  const { error: auditError } = await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: "user.invited", target_type: "profile", target_id: profile.id, metadata: { email, role: body.role } });
  if (auditError) return NextResponse.json({ error: "Invitation was sent and role saved, but the audit write failed." }, { status: 503 });
  try { await writeAdminEvent(admin.client, admin.userId, "user.invited", profile.id, { email, role: body.role }); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Could not queue invitation event." }, { status: 503 }); }
  return NextResponse.json({ user: profile, invited: true }, { status: 201 });
}
