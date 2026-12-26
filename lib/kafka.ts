export type TracklynEvent = {
  id: string;
  eventType: string;
  occurredAt: string;
  actorId: string;
  entityId: string;
  payload: Record<string, unknown>;
};

export async function publishTracklynEvents(events: TracklynEvent[]) {
  const baseUrl = process.env.KAFKA_REST_PROXY_URL?.replace(/\/$/, "");
  const username = process.env.KAFKA_REST_USERNAME;
  const password = process.env.KAFKA_REST_PASSWORD;
  const topic = process.env.KAFKA_TOPIC;
  if (!baseUrl || !username || !password || !topic) {
    throw new Error("Kafka REST configuration is missing.");
  }
  const response = await fetch(`${baseUrl}/topics/${encodeURIComponent(topic)}`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`,
      "Content-Type": "application/vnd.kafka.json.v2+json",
      Accept: "application/vnd.kafka.v2+json",
    },
    body: JSON.stringify({ records: events.map((event) => ({ key: event.entityId, value: event })) }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Kafka REST Proxy returned ${response.status}.`);
}
