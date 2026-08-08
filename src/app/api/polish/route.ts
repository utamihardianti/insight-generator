import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { redis, ENTRIES_KEY } from "@/lib/redis";
import { polishNote } from "@/lib/anthropic";
import type { Entry } from "@/lib/types";

export async function POST(request: Request) {
  const { text } = await request.json();

  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const polishedText = await polishNote(text);

  const entry: Entry = {
    id: randomUUID(),
    rawText: text,
    polishedText,
    createdAt: new Date().toISOString(),
  };

  await redis.lpush(ENTRIES_KEY, entry);

  return NextResponse.json({ entry });
}
