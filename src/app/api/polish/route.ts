import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getRedis, ENTRIES_KEY } from "@/lib/redis";
import { polishNote } from "@/lib/anthropic";
import type { Entry } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { text, entryId } = await request.json();

  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const result = await polishNote(text);
  const now = new Date().toISOString();
  const redis = getRedis();

  if (typeof entryId === "string" && entryId) {
    const existing = await redis.lrange<Entry>(ENTRIES_KEY, 0, -1);
    const index = existing.findIndex((e) => e.id === entryId);

    if (index !== -1) {
      const updated: Entry = {
        ...existing[index],
        rawText: text,
        polishedText: result.polishedText,
        doctorName: result.doctorName,
        hospital: result.hospital,
        topic: result.topic,
        actionToDo: result.actionToDo,
        updatedAt: now,
      };
      await redis.lset(ENTRIES_KEY, index, updated);
      return NextResponse.json({ entry: updated });
    }
  }

  const entry: Entry = {
    id: randomUUID(),
    rawText: text,
    polishedText: result.polishedText,
    doctorName: result.doctorName,
    hospital: result.hospital,
    topic: result.topic,
    actionToDo: result.actionToDo,
    createdAt: now,
    updatedAt: now,
  };

  await redis.lpush(ENTRIES_KEY, entry);

  return NextResponse.json({ entry });
}
