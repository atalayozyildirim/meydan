type RateLimitOptions = {
  key: string;
  limit: number;
  windowMs: number;
};

const buckets = new Map<string, { count: number; resetAt: number }>();
const fingerprints = new Map<
  string,
  { count: number; resetAt: number; firstSeenAt: number }
>();
const MAX_RATE_LIMIT_BUCKETS = 5000;
const MAX_FINGERPRINT_BUCKETS = 7000;

const SHORT_LINK_HOSTS = new Set([
  "bit.ly",
  "cutt.ly",
  "goo.gl",
  "is.gd",
  "lnkd.in",
  "ow.ly",
  "rebrand.ly",
  "s.id",
  "t.co",
  "tiny.cc",
  "tinyurl.com",
  "urlzs.com",
]);

const SUSPICIOUS_TLDS = new Set([
  "click",
  "country",
  "download",
  "gq",
  "loan",
  "mom",
  "party",
  "quest",
  "rest",
  "ru",
  "tk",
  "top",
  "work",
  "zip",
]);

function pruneExpiredBuckets(now: number) {
  if (buckets.size < MAX_RATE_LIMIT_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  if (buckets.size < MAX_RATE_LIMIT_BUCKETS) return;

  const overflow = buckets.size - MAX_RATE_LIMIT_BUCKETS;
  let removed = 0;
  for (const key of buckets.keys()) {
    buckets.delete(key);
    removed += 1;
    if (removed > overflow) break;
  }
}

function pruneExpiredFingerprints(now: number) {
  if (fingerprints.size < MAX_FINGERPRINT_BUCKETS) return;
  for (const [key, bucket] of fingerprints) {
    if (bucket.resetAt <= now) fingerprints.delete(key);
  }
  if (fingerprints.size < MAX_FINGERPRINT_BUCKETS) return;

  const overflow = fingerprints.size - MAX_FINGERPRINT_BUCKETS;
  let removed = 0;
  for (const key of fingerprints.keys()) {
    fingerprints.delete(key);
    removed += 1;
    if (removed > overflow) break;
  }
}

export function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    forwarded ||
    "unknown"
  );
}

export function normalizeSecurityText(value: unknown, maxLength = 700) {
  return typeof value === "string"
    ? value
        .toLocaleLowerCase("tr-TR")
        .normalize("NFKC")
        .replace(/https?:\/\/\S+/gi, "[url]")
        .replace(/[^\p{L}\p{N}\s!?.:_-]/gu, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength)
    : "";
}

export function checkFingerprintLimit(input: {
  scope: string;
  actor: string;
  value: unknown;
  limit: number;
  windowMs: number;
}) {
  const normalized = normalizeSecurityText(input.value);
  if (!normalized || normalized.length < 3) return null;
  const now = Date.now();
  pruneExpiredFingerprints(now);
  // Aynı kullanıcı/viewer aynı içeriği kısa sürede tekrar basarsa bot/flood olarak ele alıyoruz.
  const key = `${input.scope}:${input.actor}:${normalized}`;
  const bucket = fingerprints.get(key);
  if (!bucket || bucket.resetAt <= now) {
    fingerprints.set(key, {
      count: 1,
      resetAt: now + input.windowMs,
      firstSeenAt: now,
    });
    return null;
  }
  bucket.count += 1;
  if (bucket.count <= input.limit) return null;
  return {
    reason: "repeated_content",
    count: bucket.count,
    firstSeenAt: new Date(bucket.firstSeenAt).toISOString(),
  };
}

export function checkRateLimit({ key, limit, windowMs }: RateLimitOptions) {
  const now = Date.now();
  pruneExpiredBuckets(now);
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  bucket.count += 1;
  if (bucket.count <= limit) return null;

  return Response.json(
    { error: "Cok hizli istek gonderildi. Biraz bekleyip tekrar dene." },
    {
      status: 429,
      headers: {
        "Retry-After": Math.ceil((bucket.resetAt - now) / 1000).toString(),
      },
    },
  );
}

export function analyzeUrlSafety(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.replace(/^www\./, "").toLocaleLowerCase("en-US");
    const tld = host.split(".").at(-1) ?? "";
    if (!["http:", "https:"].includes(url.protocol)) {
      return { ok: false as const, reason: "unsupported_protocol", host };
    }
    if (url.username || url.password) {
      return { ok: false as const, reason: "url_credentials", host };
    }
    if (SHORT_LINK_HOSTS.has(host)) {
      return { ok: false as const, reason: "short_link", host };
    }
    if (SUSPICIOUS_TLDS.has(tld)) {
      return { ok: false as const, reason: "suspicious_tld", host };
    }
    if (
      /(free|nitro|airdrop|casino|bonus|claim|wallet|login|verify)/i.test(
        url.hostname + url.pathname,
      )
    ) {
      return { ok: false as const, reason: "phishing_keyword", host };
    }
    return { ok: true as const, host };
  } catch {
    return { ok: false as const, reason: "invalid_url", host: "" };
  }
}

export function extractSafeHttpUrls(message: string, limit = 5) {
  const matches = message.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  const seen = new Set<string>();
  const safe: Array<{ url: string; domain: string; title: string }> = [];
  const blocked: Array<{ url: string; reason: string; host: string }> = [];

  for (const raw of matches) {
    const value = raw.replace(/[),.]+$/g, "");
    if (seen.has(value)) continue;
    seen.add(value);
    const safety = analyzeUrlSafety(value);
    if (!safety.ok) {
      blocked.push({
        url: value.slice(0, 700),
        reason: safety.reason,
        host: safety.host,
      });
      continue;
    }
    const url = new URL(value);
    safe.push({
      url: url.toString().slice(0, 700),
      domain: safety.host.slice(0, 120),
      title: `${safety.host}${url.pathname === "/" ? "" : url.pathname}`.slice(0, 160),
    });
    if (safe.length >= limit) break;
  }

  return { safe, blocked };
}

export function detectBotSignals(input: {
  text?: unknown;
  urlsCount?: number;
  blockedUrlsCount?: number;
}) {
  const text = normalizeSecurityText(input.text, 1000);
  const signals: string[] = [];
  if ((input.urlsCount ?? 0) >= 3) signals.push("many_urls");
  if ((input.blockedUrlsCount ?? 0) > 0) signals.push("blocked_url");
  if (/(.)\1{8,}/u.test(text)) signals.push("character_spam");
  if (text.length > 0 && text.split(/\s+/).length <= 2 && text.length > 80)
    signals.push("dense_token");
  if (
    /(telegram|whatsapp|casino|airdrop|free nitro|claim reward|wallet verify)/i.test(
      text,
    )
  ) {
    signals.push("spam_keyword");
  }
  return signals;
}

export function rejectSuspiciousRequest(
  request: Request,
  body?: Record<string, unknown> | null,
) {
  const userAgent = request.headers.get("user-agent") ?? "";
  const honeypot = typeof body?.website === "string" ? body.website.trim() : "";

  if (honeypot) {
    return Response.json({ error: "Istek reddedildi." }, { status: 400 });
  }

  if (!userAgent || /(curl|wget|python-requests|scrapy|httpclient)/i.test(userAgent)) {
    return Response.json({ error: "Bot korumasi istegi reddetti." }, { status: 403 });
  }

  return null;
}

export function rejectCrossSiteMutation(request: Request) {
  const method = request.method.toUpperCase();
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) return null;

  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite && !["same-origin", "same-site", "none"].includes(fetchSite)) {
    return Response.json(
      { error: "Güvenlik kontrolü isteği reddetti." },
      { status: 403 },
    );
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return null;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (originHost !== host.toLowerCase()) {
      return Response.json(
        { error: "Güvenlik kontrolü isteği reddetti." },
        { status: 403 },
      );
    }
  } catch {
    return Response.json(
      { error: "Güvenlik kontrolü isteği reddetti." },
      { status: 403 },
    );
  }

  return null;
}
