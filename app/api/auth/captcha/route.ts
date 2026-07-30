import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../../lib/security";

export const dynamic = "force-dynamic";

function cleanText(value: unknown, maxLength = 3000) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

const TURNSTILE_TEST_SECRET_KEY = "1x0000000000000000000000000000000AA";

function isLocalRequest(request: Request) {
  const host = request.headers.get("host")?.split(":")[0] ?? "";
  return ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(host);
}

function getTurnstileSecret(request: Request) {
  const forceRealDevKey = process.env.TURNSTILE_USE_REAL_DEV_KEY === "1";
  if (
    (process.env.NODE_ENV !== "production" || isLocalRequest(request)) &&
    !forceRealDevKey
  ) {
    return TURNSTILE_TEST_SECRET_KEY;
  }
  return cleanText(process.env.TURNSTILE_SECRET_KEY, 300);
}

function getTurnstileSiteKey(request: Request) {
  const forceRealDevKey = process.env.TURNSTILE_USE_REAL_DEV_KEY === "1";
  if (
    (process.env.NODE_ENV !== "production" || isLocalRequest(request)) &&
    !forceRealDevKey
  ) {
    return "1x00000000000000000000AA";
  }
  return cleanText(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, 300);
}

export async function GET(request: Request) {
  const siteKey = getTurnstileSiteKey(request);
  return NextResponse.json({
    configured: Boolean(siteKey),
    siteKey,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const rateLimited = checkRateLimit({
    key: `auth-captcha:${getClientIp(request)}`,
    limit: 30,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const token = cleanText(body?.token, 3000);
  const secret = getTurnstileSecret(request);
  const siteKey = getTurnstileSiteKey(request);
  const usingLocalTestKey =
    (process.env.NODE_ENV !== "production" || isLocalRequest(request)) &&
    process.env.TURNSTILE_USE_REAL_DEV_KEY !== "1";

  if (
    !secret ||
    (!siteKey && process.env.NODE_ENV === "production" && !usingLocalTestKey)
  ) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Captcha yapılandırması eksik." },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: true, configured: false });
  }

  if (!token) {
    return NextResponse.json(
      { error: "Captcha dogrulamasi gerekli." },
      { status: 400 },
    );
  }

  const formData = new FormData();
  formData.set("secret", secret);
  formData.set("response", token);
  formData.set("remoteip", getClientIp(request));

  const response = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: formData,
    },
  );
  const result = (await response.json().catch(() => null)) as {
    success?: boolean;
  } | null;

  if (!response.ok || !result?.success) {
    return NextResponse.json(
      { error: "Captcha dogrulamasi basarisiz." },
      { status: 403 },
    );
  }

  return NextResponse.json({ ok: true, configured: true });
}
