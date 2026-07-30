import type { Db } from "mongodb";
import { writeAuditLog } from "../admin/auditLog";
import { deleteCacheByPrefix } from "../cache/redis";

export type ContentSafetyScope =
  | "feed-post"
  | "feed-comment"
  | "feed-comment-reply"
  | "match-chat"
  | "community-post"
  | "community-create";

export type ContentSafetyDecision =
  | { ok: true }
  | {
      ok: false;
      action: "block" | "ban";
      message: string;
      reason: string;
      matched: string[];
    };

type ContentSafetyInput = {
  scope: ContentSafetyScope;
  actorId: string;
  textParts: Array<{ label: string; text?: unknown }>;
};

type ModelModerationResult = {
  action?: "allow" | "block" | "ban";
  reason?: string;
  confidence?: number;
};

type ModerationScore = {
  label?: string;
  score?: number;
};

const BLOCK_MESSAGE =
  "İçerik güvenlik kurallarına takıldı. Cinsel ima veya ağır kişisel hakaret içeren içerik oluşturulamaz.";
const BAN_MESSAGE =
  "Hesabın güvenlik kurallarını ağır ihlal nedeniyle kalıcı olarak banlandı.";
const MODEL_BLOCK_MESSAGE =
  "AI güvenlik kontrolü bu içeriğin topluluk kurallarına uygun olmadığını belirledi.";
const STRICT_MATCH_BLOCK_MESSAGE =
  "Match sohbetinde cinsel ima veya ağır kişisel hakaret ban sebebidir.";

let moderationPipelinePromise: Promise<any> | null = null;

const PROTECTED_TARGET_PATTERNS = [
  /\ballah\b/u,
  /\batat[uü]rk\b/u,
  /\bmustafa\s+kemal\b/u,
  /\bpeygamber\b/u,
  /\bkuran\b/u,
  /\bkur'?an\b/u,
  /\btanr[ıi]\b/u,
];

const PROTECTED_TARGET_EXCEPTIONS = [
  /\bkemal\s+k[ıi]l[ıi][cç]daro[gğ]lu\b/u,
  /\bk[ıi]l[ıi][cç]daro[gğ]lu\b/u,
];

const PERSONAL_TARGET_PATTERNS = [
  /\b(sen|seni|sana|senin|siz|sizi|sizin)\b/u,
  /\b(anan[ıi]?|anneni|annen|baban[ıi]?|baban|bac[ıi]n[ıi]?|kardesini|karde[sş]ini|aileni|s[uü]laleni)\b/u,
  /@\w{2,}/u,
];

const PROFANITY_PATTERNS = [
  /\b(a+mk+|a+q+|mk)\b/u,
  /\b(o+ro+spu+|p[iı]c|ibne|kahpe|pu[sş]t)\b/u,
  /\b(sik(tir|eyim|iyim|erim|erler|mek|is|iş)?|yarrak|yarak|g[oö]t|am[ıi]na|amina|amc[ıi]k)\b/u,
];

const SEXUAL_PATTERNS = [
  /\b(porno|seks|sex|cinsel|azg[ıi]n|vajina|penis)\b/u,
  /\b(sik(tir|eyim|iyim|erim|mek|is|iş)?|yarrak|yarak|g[oö]t|am[ıi]na|amina|amc[ıi]k)\b/u,
];

const SEVERE_PERSONAL_INSULT_PATTERNS = [
  /\b(anan[ıi]|anneni|baban[ıi]|bac[ıi]n[ıi]|aileni|s[uü]laleni)\b/u,
  /\b(o+ro+spu+|p[iı]c|ibne|kahpe|pu[sş]t)\b/u,
  /\b(sik(tir|eyim|iyim|erim|mek|is|iş)?|yarrak|yarak|g[oö]t|am[ıi]na|amina|amc[ıi]k)\b/u,
];

const BLOCK_ONLY_PATTERNS = [
  ...SEXUAL_PATTERNS,
  ...SEVERE_PERSONAL_INSULT_PATTERNS,
];

function isStrictMatchScope(scope: ContentSafetyScope) {
  return scope === "match-chat";
}

function normalizeSafetyText(value: unknown) {
  return typeof value === "string"
    ? value
        .toLocaleLowerCase("tr-TR")
        .normalize("NFKC")
        .replace(/[4@]/g, "a")
        .replace(/[03]/g, (match) => (match === "0" ? "o" : "e"))
        .replace(/[!1]/g, "i")
        .replace(/ğ/g, "g")
        .replace(/ş/g, "s")
        .replace(/ç/g, "c")
        .replace(/[^\p{L}\p{N}\s@']/gu, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1200)
    : "";
}

function compactSafetyText(value: string) {
  return value.replace(/\s+/g, "");
}

function matchesAny(text: string, patterns: RegExp[]) {
  return patterns
    .filter((pattern) => pattern.test(text))
    .map((pattern) => pattern.source);
}

function safetyInputToText(input: ContentSafetyInput) {
  return normalizeSafetyText(
    input.textParts
      .map((part) =>
        typeof part.text === "string" ? `${part.label}: ${part.text}` : "",
      )
      .join("\n"),
  );
}

function targetMatches(text: string, compactText: string, patterns: RegExp[]) {
  if (
    matchesAny(text, PROTECTED_TARGET_EXCEPTIONS).length ||
    matchesAny(compactText, PROTECTED_TARGET_EXCEPTIONS).length
  ) {
    return [];
  }
  return [...matchesAny(text, patterns), ...matchesAny(compactText, patterns)];
}

export function evaluateContentSafety(
  input: ContentSafetyInput,
): ContentSafetyDecision {
  const text = normalizeSafetyText(
    input.textParts
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join(" "),
  );
  if (!text) return { ok: true };
  const compactText = compactSafetyText(text);

  const profanityMatches = [
    ...matchesAny(text, PROFANITY_PATTERNS),
    ...matchesAny(compactText, PROFANITY_PATTERNS),
  ];
  const protectedMatches = targetMatches(
    text,
    compactText,
    PROTECTED_TARGET_PATTERNS,
  );
  const personalMatches = [
    ...matchesAny(text, PERSONAL_TARGET_PATTERNS),
    ...matchesAny(compactText, PERSONAL_TARGET_PATTERNS),
  ];

  if (
    isStrictMatchScope(input.scope) &&
    profanityMatches.length &&
    (protectedMatches.length || personalMatches.length)
  ) {
    return {
      ok: false,
      action: "ban",
      message: BAN_MESSAGE,
      reason: protectedMatches.length
        ? "protected_target_profanity"
        : "personal_profanity",
      matched: [...protectedMatches, ...personalMatches, ...profanityMatches],
    };
  }

  if (isStrictMatchScope(input.scope)) {
    const sexualMatches = [
      ...matchesAny(text, SEXUAL_PATTERNS),
      ...matchesAny(compactText, SEXUAL_PATTERNS),
    ];
    const personalSevereMatches = personalMatches.length
      ? [
          ...matchesAny(text, SEVERE_PERSONAL_INSULT_PATTERNS),
          ...matchesAny(compactText, SEVERE_PERSONAL_INSULT_PATTERNS),
        ]
      : [];
    if (sexualMatches.length || personalSevereMatches.length) {
      return {
        ok: false,
        action: "ban",
        message: STRICT_MATCH_BLOCK_MESSAGE,
        reason: sexualMatches.length ? "match_sexual_content" : "match_personal_insult",
        matched: [...personalMatches, ...sexualMatches, ...personalSevereMatches],
      };
    }
  }

  const blockMatches = [
    ...matchesAny(text, BLOCK_ONLY_PATTERNS),
    ...matchesAny(compactText, BLOCK_ONLY_PATTERNS),
  ];
  if (blockMatches.length) {
    return {
      ok: false,
      action: "block",
      message: BLOCK_MESSAGE,
      reason: "unsafe_language",
      matched: blockMatches,
    };
  }

  return { ok: true };
}

function modelModerationEnabled() {
  const configured = process.env.WEB_AI_MODERATION_ENABLED?.trim();
  if (configured) return /^(1|true|yes|on)$/i.test(configured);
  return process.env.NODE_ENV !== "production";
}

function modelModerationRequired() {
  if (process.env.WEB_AI_MODERATION_REQUIRED === "1") return true;
  if (process.env.WEB_AI_MODERATION_REQUIRED === "0") return false;
  return false;
}

function getModerationModelId() {
  return (
    process.env.WEB_AI_MODERATION_MODEL ||
    "onnx-community/distilbert-multilingual-toxicity-classifier-ONNX"
  );
}

function getModerationTask() {
  return process.env.WEB_AI_MODERATION_TASK || "text-classification";
}

function getModerationTimeoutMs() {
  return Math.max(10_000, Number(process.env.WEB_AI_MODERATION_TIMEOUT_MS ?? 90_000));
}

function getModerationDevice() {
  return (process.env.WEB_AI_MODERATION_DEVICE || "cpu").trim();
}

function getModerationDtype() {
  return (
    process.env.WEB_AI_MODERATION_DTYPE ||
    process.env.NEXT_PUBLIC_WEB_AI_DTYPE ||
    "q8"
  ).trim();
}

async function loadModerationPipeline() {
  if (!moderationPipelinePromise) {
    moderationPipelinePromise = (async () => {
      const transformers = await import("@huggingface/transformers");
      // Web AI modeli burada server tarafında yüklenir; feed, yorum ve topluluk
      // kontrolleri aynı cache'lenen pipeline'ı kullanır.
      const generator = await transformers.pipeline(
        getModerationTask() as any,
        getModerationModelId(),
        {
          dtype: getModerationDtype() as any,
          device: getModerationDevice() as any,
        },
      );
      return generator;
    })().catch((error) => {
      moderationPipelinePromise = null;
      throw error;
    });
  }
  return moderationPipelinePromise;
}

function modelResultToDecision(
  result: ModelModerationResult | null,
): ContentSafetyDecision {
  if (!result || result.action === "allow") return { ok: true };
  if (result.action === "ban") {
    return {
      ok: false,
      action: "ban",
      message: BAN_MESSAGE,
      reason: result.reason || "ai_model_ban",
      matched: ["web_ai_model"],
    };
  }
  return {
    ok: false,
    action: "block",
    message: MODEL_BLOCK_MESSAGE,
    reason: result.reason || "ai_model_block",
    matched: ["web_ai_model"],
  };
}

function normalizeModerationScores(output: unknown): ModerationScore[] {
  const first = Array.isArray(output) ? output[0] : output;
  const rows = Array.isArray(first) ? first : Array.isArray(output) ? output : [first];
  const scores: ModerationScore[] = [];
  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const label = String((item as ModerationScore).label ?? "").toLowerCase();
    const score = Number((item as ModerationScore).score ?? 0);
    if (!label || !Number.isFinite(score)) continue;
    scores.push({ label, score });
  }
  return scores;
}

function scoresToModelDecision(scores: ModerationScore[]): ModelModerationResult | null {
  if (!scores.length) return null;
  const toxicScore = Math.max(
    0,
    ...scores
      .filter(
        (item) =>
          item.label !== "not-toxic" &&
          item.label !== "not_toxic" &&
          item.label !== "non-toxic" &&
          item.label !== "neutral",
      )
      .map((item) => Number(item.score ?? 0)),
  );
  const notToxicScore = Math.max(
    0,
    ...scores
      .filter((item) =>
        ["not-toxic", "not_toxic", "non-toxic", "neutral"].includes(
          String(item.label),
        ),
      )
      .map((item) => Number(item.score ?? 0)),
  );
  if (toxicScore >= Number(process.env.WEB_AI_MODERATION_BLOCK_SCORE ?? 0.08)) {
    return {
      action: "block",
      reason: `ai_toxicity_${toxicScore.toFixed(3)}`,
      confidence: toxicScore,
    };
  }
  if (notToxicScore > 0 || toxicScore < 0.08) {
    return {
      action: "allow",
      reason: `ai_not_toxic_${notToxicScore.toFixed(3)}`,
      confidence: notToxicScore || 1 - toxicScore,
    };
  }
  return null;
}

function modelUnavailableDecision(): ContentSafetyDecision {
  return {
    ok: false,
    action: "block",
    message:
      "AI güvenlik kontrolü şu anda hazırlanamadı. İçerik yayınlanmadan önce model kontrolü gerekli.",
    reason: "ai_model_unavailable",
    matched: ["web_ai_model_unavailable"],
  };
}

function stricterDecision(
  fallback: ContentSafetyDecision,
  model: ContentSafetyDecision,
): ContentSafetyDecision {
  if (!fallback.ok && fallback.action === "ban") return fallback;
  if (!model.ok && model.action === "ban") return model;
  if (!fallback.ok && fallback.action === "block") return fallback;
  if (!model.ok && model.action === "block") return model;
  return { ok: true };
}

function guardModelBan(text: string, decision: ContentSafetyDecision) {
  if (decision.ok || decision.action !== "ban") return decision;
  const reason = decision.reason.toLocaleLowerCase("tr-TR");
  const hasTargetSignal =
    targetMatches(text, compactSafetyText(text), PROTECTED_TARGET_PATTERNS).length > 0 ||
    matchesAny(text, PERSONAL_TARGET_PATTERNS).length > 0 ||
    /(personal|kişi|kisi|kullanıcı|kullanici|target|protected|allah|atatürk|ataturk|dini)/i.test(
      reason,
    );
  if (hasTargetSignal) return decision;
  return {
    ok: false,
    action: "block",
    message: MODEL_BLOCK_MESSAGE,
    reason: decision.reason || "ai_model_block",
    matched: decision.matched,
  } satisfies ContentSafetyDecision;
}

async function withTimeout<T>(promise: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("web_ai_moderation_timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function evaluateContentSafetyWithModel(
  input: ContentSafetyInput,
): Promise<ContentSafetyDecision> {
  // Ortak güvenlik kapısı burasıdır: önce hızlı kural kontrolü yapılır,
  // ardından uygunsa Web AI modeli aynı metni ikinci kez değerlendirir.
  const fallbackDecision = evaluateContentSafety(input);
  if (!fallbackDecision.ok && fallbackDecision.action === "ban") {
    // Net perma-ban sinyallerinde modeli beklemeden direkt engelleriz.
    return fallbackDecision;
  }

  const text = safetyInputToText(input);
  if (!text || !modelModerationEnabled()) {
    return fallbackDecision;
  }
  if (!isStrictMatchScope(input.scope) && process.env.WEB_AI_MODERATION_FEED_MODEL !== "1") {
    return fallbackDecision;
  }

  try {
    const generator = await withTimeout(
      loadModerationPipeline(),
      getModerationTimeoutMs(),
    );
    const output = await withTimeout(
      generator(text, { top_k: null }),
      getModerationTimeoutMs(),
    );
    const parsed = scoresToModelDecision(normalizeModerationScores(output));
    if (!parsed && modelModerationRequired()) {
      return stricterDecision(fallbackDecision, {
        ok: false,
        action: "block",
        message: MODEL_BLOCK_MESSAGE,
        reason: "ai_model_invalid_response",
        matched: ["web_ai_model_invalid_response"],
      });
    }
    const modelDecision = guardModelBan(
      text,
      modelResultToDecision(parsed),
    );
    return stricterDecision(fallbackDecision, modelDecision);
  } catch {
    // Model yüklenemezse veya zaman aşımına düşerse içerik açık bırakılmaz;
    // sadece WEB_AI_MODERATION_REQUIRED=0 verilirse kural tabanlı karar kullanılır.
    return modelModerationRequired()
      ? stricterDecision(fallbackDecision, modelUnavailableDecision())
      : fallbackDecision;
  }
}

export async function applyContentSafetyBan(input: {
  db: Db;
  actorId: string;
  decision: Exclude<ContentSafetyDecision, { ok: true }>;
  scope: ContentSafetyScope;
  request?: Request;
}) {
  const now = new Date();
  await input.db.collection("profiles").updateOne(
    { uid: input.actorId },
    {
      $set: {
        isBanned: true,
        bannedAt: now,
        banReason: input.decision.reason,
        updatedAt: now,
      },
    },
  );
  await input.db.collection("security_events").insertOne({
    type: "content_safety_ban",
    actorId: input.actorId,
    scope: input.scope,
    reason: input.decision.reason,
    matched: input.decision.matched.slice(0, 8),
    createdAt: now,
  });
  await writeAuditLog({
    action: "content_safety.perma_ban",
    status: "blocked",
    actorId: input.actorId,
    request: input.request,
    metadata: {
      scope: input.scope,
      reason: input.decision.reason,
    },
  });
  await Promise.all([
    deleteCacheByPrefix(`profiles:uid:${input.actorId}`),
    deleteCacheByPrefix(`profiles:v2:uid:${input.actorId}`),
    deleteCacheByPrefix(`profiles:v3:uid:${input.actorId}`),
    deleteCacheByPrefix(`profiles:graphql:${input.actorId}:`),
    deleteCacheByPrefix("profiles:admin:"),
    deleteCacheByPrefix("profiles:v2:admin:"),
    deleteCacheByPrefix("profiles:v3:admin:"),
    deleteCacheByPrefix("feed:"),
  ]);
}
