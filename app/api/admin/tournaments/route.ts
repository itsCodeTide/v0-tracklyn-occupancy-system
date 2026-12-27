import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const { data, error } = await admin.client.from("tournaments").select("*").order("starts_at").limit(200);
  if (error) return NextResponse.json({ error: "Could not load saved tournaments. Apply the tournament migration." }, { status: 503 });
  return NextResponse.json({ tournaments: data ?? [] });
}

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid tournament details." }, { status: 400 }); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const gameType = typeof body.gameType === "string" ? body.gameType.trim() : "";
  const slug = (typeof body.slug === "string" ? body.slug.trim() : title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const startsAt = new Date(String(body.startsAt ?? ""));
  const registrationDeadline = new Date(String(body.registrationDeadline ?? ""));
  const totalSlots = Number(body.totalSlots);
  const entryFeeMinor = Number(body.entryFeeMinor);
  const prizePoolMinor = Number(body.prizePoolMinor ?? 0);
  const teamSize = Number(body.teamSize ?? 1);
  if (title.length < 3 || title.length > 160 || !gameType || gameType.length > 80 || !slug || slug.length > 160 || Number.isNaN(startsAt.getTime()) || Number.isNaN(registrationDeadline.getTime()) || registrationDeadline > startsAt || !Number.isInteger(totalSlots) || totalSlots < 1 || totalSlots > 10000 || !Number.isSafeInteger(entryFeeMinor) || entryFeeMinor < 0 || !Number.isSafeInteger(prizePoolMinor) || prizePoolMinor < 0 || !Number.isInteger(teamSize) || teamSize < 1 || teamSize > 100) {
    return NextResponse.json({ error: "Check title, game, dates, slot count, fee, prize, and team size." }, { status: 400 });
  }
  const status = body.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  const row = { title, slug, game_type: gameType, description: typeof body.description === "string" ? body.description.trim().slice(0, 5000) : "", rules: typeof body.rules === "string" ? body.rules.trim().slice(0, 10000) : "", location: typeof body.location === "string" ? body.location.trim().slice(0, 300) : "", starts_at: startsAt.toISOString(), registration_deadline: registrationDeadline.toISOString(), total_slots: totalSlots, entry_fee_minor: entryFeeMinor, prize_pool_minor: prizePoolMinor, team_size: teamSize, image_url: typeof body.imageUrl === "string" && body.imageUrl.startsWith("https://") ? body.imageUrl : null, featured: body.featured === true, status, created_by: admin.userId };
  const { data, error } = await admin.client.from("tournaments").insert(row).select("*").single();
  if (error || !data) return NextResponse.json({ error: "Could not save tournament. Check that its slug is unique and the migration is applied." }, { status: 409 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: `tournament.${status.toLowerCase()}`, target_type: "tournament", target_id: data.id, metadata: { slug } });
  try { await writeAdminEvent(admin.client, admin.userId, `tournament.${status.toLowerCase()}`, data.id, { slug, gameType }); }
  catch { return NextResponse.json({ error: "Tournament saved, but the integration event could not be queued." }, { status: 503 }); }
  return NextResponse.json({ tournament: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { tournamentId?: string; status?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid tournament action." }, { status: 400 }); }
  if (!body.tournamentId || !["PUBLISHED", "DRAFT", "CANCELLED"].includes(body.status ?? "")) return NextResponse.json({ error: "Choose a tournament and valid status." }, { status: 400 });
  const { data, error } = await admin.client.from("tournaments").update({ status: body.status }).eq("id", body.tournamentId).select("id,slug,status").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Tournament update failed." }, { status: 404 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: `tournament.${data.status.toLowerCase()}`, target_type: "tournament", target_id: data.id, metadata: { slug: data.slug } });
  return NextResponse.json({ tournament: data });
}
