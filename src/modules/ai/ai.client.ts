import type { CreatorAnalysis } from "./ai.types";

const FALLBACK_MESSAGE = "AI analizi şu anda oluşturulamadı.";

export async function requestCreatorAnalysis(prompt: string): Promise<CreatorAnalysis> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return fallbackAnalysis();

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: "You return compact valid JSON only." },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      response_format: { type: "json_object" },
    }),
    cache: "no-store",
  }).catch(() => null);

  if (!response?.ok) return fallbackAnalysis();
  const payload = (await response.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: string } }>;
  } | null;
  return parseAnalysis(payload?.choices?.[0]?.message?.content);
}

export function fallbackAnalysis(): CreatorAnalysis {
  return {
    summary: FALLBACK_MESSAGE,
    strengths: [],
    weaknesses: [],
    suggestions: [],
    bestStreamingTimes: [],
    chatInsights: [],
    growthTips: [],
  };
}

function parseAnalysis(raw: unknown): CreatorAnalysis {
  if (typeof raw !== "string") return fallbackAnalysis();
  const parsed = safeJson(raw);
  if (!parsed) return fallbackAnalysis();
  return {
    summary: stringField(parsed.summary) || FALLBACK_MESSAGE,
    strengths: stringArray(parsed.strengths),
    weaknesses: stringArray(parsed.weaknesses),
    suggestions: stringArray(parsed.suggestions),
    bestStreamingTimes: stringArray(parsed.bestStreamingTimes),
    chatInsights: stringArray(parsed.chatInsights),
    growthTips: stringArray(parsed.growthTips),
  };
}

function safeJson(raw: string) {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function stringField(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 500) : "";
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => stringField(item)).filter(Boolean).slice(0, 8)
    : [];
}
