import { Redis } from "@upstash/redis";

export const ENTRIES_KEY = "insight-notepad:entries";

let client: Redis | null = null;

export function getRedis(): Redis {
  if (client) return client;

  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new Error(
      "Missing Redis credentials. Set KV_REST_API_URL/KV_REST_API_TOKEN " +
        "(or UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN) in your environment."
    );
  }

  client = new Redis({ url, token });
  return client;
}
