import { randomUUID } from "crypto";
import { getRedis, ENTRIES_KEY } from "@/lib/redis";
import { splitIntoInsights } from "@/lib/anthropic";
import type { Entry, Insight } from "@/lib/types";

export async function processEntryInsights(entryId: string, updatedAtSnapshot: string) {
  const redis = getRedis();

  const entries = await redis.lrange<Entry>(ENTRIES_KEY, 0, -1);
  const entry = entries.find((e) => e.id === entryId);
  if (!entry) return;

  const split = await splitIntoInsights(entry.rawText);
  const now = new Date().toISOString();
  const insights: Insight[] = split.map((s) => ({
    id: randomUUID(),
    topic: s.topic,
    insightText: s.insightText,
    createdAt: now,
  }));

  // Re-read the latest state right before writing back — if the entry was
  // revised again while this background job was running, discard this
  // result rather than overwriting the newer edit's (in-flight) processing.
  const latest = await redis.lrange<Entry>(ENTRIES_KEY, 0, -1);
  const index = latest.findIndex((e) => e.id === entryId);
  if (index === -1) return;
  if (latest[index].updatedAt !== updatedAtSnapshot) return;

  const updated: Entry = {
    ...latest[index],
    insights,
    insightsStatus: "done",
  };
  await redis.lset(ENTRIES_KEY, index, updated);
}
