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

const SYSTEM_PROMPT = `You are helping a medical advisor turn raw, informal notes from HCP (healthcare provider) conversations into a polished, actionable insight.

Rules:
- Rewrite the raw note into a clear, professional, well-structured insight. Fix typos and grammar.
- Preserve all factual content and any context mentioned in the note (e.g. doctor's name, date, product, specialty), but do not invent details that are not present.
- Make it actionable: highlight what matters for follow-up or decision-making, not just a restatement of the raw text.
- Always write the polished insight in English, regardless of what language the raw note is written in (e.g. Indonesian input still produces an English insight).
- Keep it concise: a short paragraph, or a few bullet points if that fits the content better.
- Output only the polished insight text. No preamble, no labels, no markdown headers.`;

export async function polishNote(rawText: string): Promise<string> {
  const message = await getAnthropic().messages.create({
    model: "claude-sonnet-5",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: rawText }],
  });

  const textBlock = message.content.find((block) => block.type === "text");
  return textBlock && textBlock.type === "text" ? textBlock.text.trim() : "";
}
