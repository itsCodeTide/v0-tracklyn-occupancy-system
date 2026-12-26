import { Redis } from "@upstash/redis";

let redis: Redis | null | undefined;

function getRedis() {
  if (redis !== undefined) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  redis = url && token ? new Redis({ url, token }) : null;
  return redis;
}

export async function isAdminRateLimited(userId: string) {
  const client = getRedis();
  if (!client) return false;
  const key = `tracklyn:admin:rate:${userId}`;
  const count = await client.incr(key);
  if (count === 1) await client.expire(key, 60);
  return count > 60;
}
