import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { publishTracklynEvents } from "@/lib/kafka";
import { createServiceClient } from "@/lib/server-auth";

export const runtime = "nodejs";

function authorized(request: Request) {
  const expected = process.env.CRON_SECRET;
  const actual = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!expected || !actual) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(actual);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let client;
  try { client = createServiceClient(); }
  catch { return NextResponse.json({ error: "Supabase server key is missing." }, { status: 503 }); }
  const { data: rows, error } = await client.from("integration_outbox")
    .select("id,event_type,entity_id,actor_id,payload,created_at,attempts")
    .is("delivered_at", null).lte("available_at", new Date().toISOString())
    .order("created_at", { ascending: true }).limit(100);
  if (error) return NextResponse.json({ error: "Could not read integration outbox. Apply the latest migration." }, { status: 503 });
  if (!rows?.length) return NextResponse.json({ published: 0 });
  try {
    await publishTracklynEvents(rows.map((row) => ({
      id: row.id,
      eventType: row.event_type,
      occurredAt: row.created_at,
      actorId: row.actor_id ?? "system",
      entityId: row.entity_id,
      payload: row.payload as Record<string, unknown>,
    })));
    const { error: updateError } = await client.from("integration_outbox").update({ delivered_at: new Date().toISOString(), last_error: null })
      .in("id", rows.map((row) => row.id));
    if (updateError) return NextResponse.json({ error: "Kafka accepted events, but delivery state could not be updated; duplicate delivery may occur on retry." }, { status: 503 });
    return NextResponse.json({ published: rows.length });
  } catch (publishError) {
    const message = publishError instanceof Error ? publishError.message.slice(0, 900) : "Kafka publish failed.";
    for (const row of rows) {
      const attempts = Number(row.attempts) + 1;
      const delaySeconds = Math.min(3600, 2 ** Math.min(attempts, 10));
      await client.from("integration_outbox").update({ attempts, last_error: message, available_at: new Date(Date.now() + delaySeconds * 1000).toISOString() }).eq("id", row.id);
    }
    return NextResponse.json({ error: "Kafka publish failed; events remain queued for retry." }, { status: 503 });
  }
}
