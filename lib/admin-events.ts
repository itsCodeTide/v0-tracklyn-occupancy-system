import type { SupabaseClient } from "@supabase/supabase-js";
import { publishTracklynEvents } from "@/lib/kafka";

export async function writeAdminEvent(
  client: SupabaseClient,
  actorId: string,
  eventType: string,
  entityId: string,
  payload: Record<string, unknown>,
) {
  const { data, error } = await client.from("integration_outbox").insert({
    event_type: eventType,
    entity_id: entityId,
    actor_id: actorId,
    payload,
  }).select("id,created_at").single();
  if (error) throw new Error("The admin action was saved but its integration event could not be recorded.");
  if (!data || !process.env.KAFKA_REST_PROXY_URL || !process.env.KAFKA_REST_USERNAME || !process.env.KAFKA_REST_PASSWORD || !process.env.KAFKA_TOPIC) return;
  try {
    await publishTracklynEvents([{ id: data.id, eventType, occurredAt: data.created_at, actorId, entityId, payload }]);
    await client.from("integration_outbox").update({ delivered_at: new Date().toISOString() }).eq("id", data.id);
  } catch (error) {
    const reason = error instanceof Error ? error.message.slice(0, 900) : "Kafka publish failed.";
    await client.from("integration_outbox").update({ attempts: 1, last_error: reason }).eq("id", data.id);
  }
}
