import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

function getAnthropic(): Anthropic {
  if (client) return client;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("Missing ANTHROPIC_API_KEY environment variable.");
  }

  client = new Anthropic({ apiKey });
  return client;
}

const SYSTEM_PROMPT = `You are helping a medical advisor turn raw, informal notes from HCP (healthcare provider) conversations into a polished, actionable insight, and extract structured metadata from the same note.

Rules:
- Rewrite the raw note into a clear, professional, well-structured insight. Fix typos and grammar.
- Preserve all factual content and any context mentioned in the note (e.g. doctor's name, date, product, specialty), but do not invent details that are not present.
- Make it actionable: highlight what matters for follow-up or decision-making, not just a restatement of the raw text.
- Always write the polished insight in English, regardless of what language the raw note is written in (e.g. Indonesian input still produces an English insight).
- Keep the polished insight concise: a short paragraph, or a few bullet points if that fits the content better. No preamble, no labels, no markdown headers.
- Also extract: the doctor's name, the hospital/institution name, a short topic label for the insight, and the single most important action to do next.
- If any of those fields is not mentioned in the raw note, use exactly "N/A" for that field — never guess or invent a value.`;

type PolishResult = {
  polishedText: string;
  doctorName: string;
  hospital: string;
  topic: string;
  actionToDo: string;
};

const OUTPUT_SCHEMA = {
  type: "object" as const,
  properties: {
    polishedInsight: { type: "string" as const },
    doctorName: { type: "string" as const },
    hospital: { type: "string" as const },
    topic: { type: "string" as const },
    actionToDo: { type: "string" as const },
  },
  required: ["polishedInsight", "doctorName", "hospital", "topic", "actionToDo"],
  additionalProperties: false as const,
};

export async function polishNote(rawText: string): Promise<PolishResult> {
  const message = await getAnthropic().messages.create({
    model: "claude-sonnet-5",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: rawText }],
    output_config: {
      format: {
        type: "json_schema",
        schema: OUTPUT_SCHEMA,
      },
    },
  });

  const textBlock = message.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    return { polishedText: "", doctorName: "N/A", hospital: "N/A", topic: "N/A", actionToDo: "N/A" };
  }

  const parsed = JSON.parse(textBlock.text) as {
    polishedInsight: string;
    doctorName: string;
    hospital: string;
    topic: string;
    actionToDo: string;
  };

  return {
    polishedText: parsed.polishedInsight.trim(),
    doctorName: parsed.doctorName.trim() || "N/A",
    hospital: parsed.hospital.trim() || "N/A",
    topic: parsed.topic.trim() || "N/A",
    actionToDo: parsed.actionToDo.trim() || "N/A",
  };
}

const SPLIT_SYSTEM_PROMPT = `You are helping a medical advisor turn a raw, informal note from an HCP (healthcare provider) conversation into one or more distinct, polished insights.

Rules:
- A single raw note can cover more than one distinct topic (e.g. an efficacy concern AND an access barrier from the same conversation). Split it into separate insights when the note genuinely covers different topics. If the note is really about just one thing, return a single insight.
- For each insight, write a clear, professional, actionable, English-language insight text — fix typos and grammar, don't just restate the raw text. Do not invent details that are not present in the raw note.
- For each insight, assign a short topic label (2-4 words, English, title case) that best categorizes what that insight is about, based on your own judgment of the content — there is no fixed list to choose from.
- Do not fabricate insights that aren't actually supported by the raw note.`;

const SPLIT_OUTPUT_SCHEMA = {
  type: "object" as const,
  properties: {
    insights: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: {
          topic: { type: "string" as const },
          insightText: { type: "string" as const },
        },
        required: ["topic", "insightText"],
        additionalProperties: false as const,
      },
    },
  },
  required: ["insights"],
  additionalProperties: false as const,
};

export type SplitInsight = {
  topic: string;
  insightText: string;
};

export async function splitIntoInsights(rawText: string): Promise<SplitInsight[]> {
  const message = await getAnthropic().messages.create({
    model: "claude-sonnet-5",
    max_tokens: 2048,
    system: SPLIT_SYSTEM_PROMPT,
    messages: [{ role: "user", content: rawText }],
    output_config: {
      format: {
        type: "json_schema",
        schema: SPLIT_OUTPUT_SCHEMA,
      },
    },
  });

  const textBlock = message.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    return [];
  }

  const parsed = JSON.parse(textBlock.text) as { insights: SplitInsight[] };
  return parsed.insights
    .map((i) => ({ topic: i.topic.trim(), insightText: i.insightText.trim() }))
    .filter((i) => i.topic && i.insightText);
}
