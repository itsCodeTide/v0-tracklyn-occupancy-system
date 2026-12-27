import type { SupabaseClient } from "@supabase/supabase-js";

export async function writeAdminEvent(client: SupabaseClient, actorId: string, eventType: string, entityId: string, payload: Record<string, unknown>) {
  const { error } = await client.from("integration_outbox").insert({ event_type: eventType, entity_id: entityId, actor_id: actorId, payload });
  if (error) throw new Error("The admin action was saved but its audit event could not be recorded.");
}
