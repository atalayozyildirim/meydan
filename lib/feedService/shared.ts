import {
  checkFingerprintLimit,
  checkRateLimit,
  detectBotSignals,
  extractSafeHttpUrls,
  getClientIp,
  rejectSuspiciousRequest,
} from "../security";
import { cleanPlainText } from "../security/xss";
import type { FeedComment, FeedPoll, FeedPost } from "./types";

export const AUTHOR_PROFILE_PROJECTION = {
  uid: 1,
  email: 1,
  displayName: 1,
  username: 1,
  photoURL: 1,
  badge: 1,
  badges: 1,
  role: 1,
  isAdmin: 1,
  isBanned: 1,
  boostExpiresAt: 1,
  profileBoostExpiresAt: 1,
  feedBoostExpiresAt: 1,
};

export const FEED_LIST_PROJECTION = {
  comments: 0,
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

// MongoDB yoksa localPosts dev ortaminda feed'i hafizada tutar.
// REST ve GraphQL ayni servisi kullandigi icin iki API de ayni local veriyi gorur.
export const localPosts: FeedPost[] = [];
export const localFollows = new Set<string>();
export const MAX_LOCAL_POSTS = 200;
export const MAX_LOCAL_FOLLOWS = 5000;
export const MAX_MENTIONS_PER_CONTENT = 10;

export function cleanText(value: unknown, max = 420) {
  return cleanPlainText(value, max);
}

export function cleanImageUrl(value: unknown) {
  const imageUrl = cleanText(value, 700);
  if (!imageUrl) return "";
  if (imageUrl.startsWith("/uploads/feed/")) return imageUrl;
  if (imageUrl.startsWith("/api/uploads?url=")) return imageUrl;
  try {
    const url = new URL(imageUrl);
    return ["http:", "https:"].includes(url.protocol)
      ? url.toString().slice(0, 700)
      : "";
  } catch {
    return "";
  }
}

export function cleanGifUrl(value: unknown) {
  const gifUrl = cleanText(value, 700);
  if (!gifUrl) return "";
  try {
    const url = new URL(gifUrl);
    const host = url.hostname.toLocaleLowerCase("en-US");
    const allowedHosts = [
      "tenor.com",
      "media.tenor.com",
      "c.tenor.com",
      "giphy.com",
      "media.giphy.com",
      "i.giphy.com",
      "media0.giphy.com",
      "media1.giphy.com",
      "media2.giphy.com",
      "media3.giphy.com",
      "media4.giphy.com",
    ];
    const trustedHost = allowedHosts.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
    const pathname = url.pathname.toLocaleLowerCase("en-US");
    const looksLikeGif =
      pathname.endsWith(".gif") ||
      pathname.includes(".gif?") ||
      (host.includes("media.tenor.com") && pathname.includes("/images/")) ||
      (host.includes("media.giphy.com") && pathname.includes("/media/"));
    return url.protocol === "https:" && trustedHost && looksLikeGif
      ? url.toString().slice(0, 700)
      : "";
  } catch {
    return "";
  }
}

export function cleanPoll(value: unknown): FeedPoll | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const question = cleanText(raw.question, 160);
  const sourceOptions = Array.isArray(raw.options) ? raw.options : [];
  const options = Array.from(
    new Set(
      sourceOptions
        .map((item) =>
          typeof item === "string"
            ? cleanText(item, 80)
            : cleanText((item as Record<string, unknown> | null)?.text, 80),
        )
        .filter(Boolean),
    ),
  )
    .slice(0, 4)
    .map((text, index) => ({
      id: crypto.randomUUID(),
      text,
      votes: [] as string[],
      order: index,
    }))
    .map(({ order: _order, ...option }) => option);

  if (!question || options.length < 2) return undefined;
  return {
    question,
    options,
    createdAt: new Date(),
  };
}

export function countPostReplies(comments?: FeedComment[]) {
  return (comments ?? []).reduce(
    (total, comment) => total + 1 + (comment.replies?.length ?? 0),
    0,
  );
}

export function assertSafeBody(
  request: Request | undefined,
  body?: Record<string, unknown> | null,
) {
  if (!request) return;
  const rejected = rejectSuspiciousRequest(request, body);
  if (!rejected) return;
  throw new ApiError("Istek reddedildi.", rejected.status);
}

export function assertRateLimit(
  request: Request | undefined,
  key: string,
  limit: number,
) {
  if (!request) return;
  const blocked = checkRateLimit({
    key: `${key}:${getClientIp(request)}`,
    limit,
    windowMs: 60_000,
  });
  if (!blocked) return;
  throw new ApiError(
    "Cok hizli istek gonderildi. Biraz bekleyip tekrar dene.",
    blocked.status,
  );
}

export function assertContentBotGuard(input: {
  request: Request | undefined;
  scope: string;
  actor: string;
  text?: string;
  gifUrl?: string;
  limit?: number;
}) {
  if (!input.request) return;
  const linkAnalysis = extractSafeHttpUrls(input.text ?? "");
  const blockedGif = input.gifUrl ? extractSafeHttpUrls(input.gifUrl).blocked : [];
  const signals = detectBotSignals({
    text: input.text,
    urlsCount: linkAnalysis.safe.length + linkAnalysis.blocked.length,
    blockedUrlsCount: linkAnalysis.blocked.length + blockedGif.length,
  });
  if (signals.length >= 2 || blockedGif.length > 0) {
    throw new ApiError("Bot/spam korumasi bu icerigi engelledi.", 403);
  }
  const repeated = checkFingerprintLimit({
    scope: input.scope,
    actor: input.actor,
    value: `${input.text ?? ""} ${input.gifUrl ?? ""}`,
    limit: input.limit ?? 2,
    windowMs: 90_000,
  });
  if (repeated) {
    throw new ApiError(
      "Ayni icerik cok sik gonderildi. Biraz bekleyip tekrar dene.",
      429,
    );
  }
}

export function cleanMentionUsername(value: unknown) {
  return cleanText(value, 24)
    .replace(/^@+/, "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9_]/g, "");
}

export function extractMentionUsernames(text: string) {
  if (!text) return [];
  const usernames: string[] = [];
  const seen = new Set<string>();
  const mentionPattern = /(^|[^A-Za-z0-9_])@([A-Za-z0-9_]{3,24})(?![A-Za-z0-9_])/g;
  let match: RegExpExecArray | null;
  while ((match = mentionPattern.exec(text))) {
    const username = cleanMentionUsername(match[2]);
    if (!username || seen.has(username)) continue;
    seen.add(username);
    usernames.push(username);
  }
  if (usernames.length > MAX_MENTIONS_PER_CONTENT) {
    throw new ApiError(
      `En fazla ${MAX_MENTIONS_PER_CONTENT} kullanıcı etiketlenebilir.`,
      400,
    );
  }
  return usernames;
}
