import { NextResponse } from "next/server";
import { after } from "next/server";
import { randomUUID } from "crypto";
import { getRedis, ENTRIES_KEY } from "@/lib/redis";
import { polishNote } from "@/lib/anthropic";
import { processEntryInsights } from "@/lib/insights";
import type { Entry } from "@/lib/types";

export const dynamic = "force-dynamic";
// Give the after() background insight-splitting work room to finish
// (Claude call + a couple of Redis round trips) before Vercel cuts the
// function off. Actual cap depends on the Vercel plan.
export const maxDuration = 60;

export async function POST(request: Request) {
  const { text, entryId } = await request.json();

  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const result = await polishNote(text);
  const now = new Date().toISOString();
  const redis = getRedis();

  let entry: Entry;

  if (typeof entryId === "string" && entryId) {
    const existing = await redis.lrange<Entry>(ENTRIES_KEY, 0, -1);
    const index = existing.findIndex((e) => e.id === entryId);

    if (index !== -1) {
      entry = {
        ...existing[index],
        rawText: text,
        polishedText: result.polishedText,
        doctorName: result.doctorName,
        hospital: result.hospital,
        topic: result.topic,
        actionToDo: result.actionToDo,
        updatedAt: now,
        insightsStatus: "pending",
      };
      await redis.lset(ENTRIES_KEY, index, entry);
      after(() => processEntryInsights(entry.id, entry.updatedAt));
      return NextResponse.json({ entry });
    }
  }

  entry = {
    id: randomUUID(),
    rawText: text,
    polishedText: result.polishedText,
    doctorName: result.doctorName,
    hospital: result.hospital,
    topic: result.topic,
    actionToDo: result.actionToDo,
    createdAt: now,
    updatedAt: now,
    insightsStatus: "pending",
    insights: [],
  };

  await redis.lpush(ENTRIES_KEY, entry);
  after(() => processEntryInsights(entry.id, entry.updatedAt));

  return NextResponse.json({ entry });
}
