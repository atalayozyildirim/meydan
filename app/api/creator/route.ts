import { NextResponse } from "next/server";
import { isAdminAuth } from "../../../lib/admin/adminAuth";
import { cacheJson, deleteCacheByPrefix } from "../../../lib/cache/redis";
import { hasMongoConfig } from "../../../lib/db/mongodb";
import { rejectSuspiciousRequest } from "../../../lib/security";
import { cleanPlainText } from "../../../lib/security/xss";
import {
  verifyAuthRequest,
  verifyAuthToken,
} from "../../../lib/server/serverAuth";
import {
  DASHBOARD_CACHE_PLATFORM_FALLBACK,
  DASHBOARD_CACHE_SECONDS,
} from "../../../src/modules/dashboard/dashboard.constants";
import {
  getDashboardData,
  submitCreatorApplication,
} from "../../../src/modules/dashboard/dashboard.service";

function cleanText(value: unknown, maxLength = 160) {
  return cleanPlainText(value, maxLength);
}

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return jsonError("Creator paneli icin MongoDB gerekli.", 503);
  }

  const params = new URL(request.url).searchParams;
  const uid = cleanText(params.get("uid"), 160);
  if (!uid) return jsonError("Kullanici id gerekli.", 400);

  const auth = await verifyAuthToken(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);
  if (auth.uid !== uid && !(await isAdminAuth(auth))) {
    return jsonError("Analiz verilerini sadece kendi hesabinda gorebilirsin.", 403);
  }

  const requestedPlatform = cleanText(params.get("platform"), 24);
  const realtime = params.get("realtime") === "1";
  const loadPayload = () => getDashboardData({ uid, requestedPlatform });
  const payload = realtime
    ? await loadPayload()
    : await cacheJson(cacheKey(uid, requestedPlatform), DASHBOARD_CACHE_SECONDS, loadPayload);

  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const blocked = rejectSuspiciousRequest(request, body);
  if (blocked) return blocked;
  if (!hasMongoConfig()) {
    return jsonError("Creator islemi icin MongoDB gerekli.", 503);
  }

  const uid = cleanText(body?.uid, 160);
  if (!uid) return jsonError("Kullanici id gerekli.", 400);

  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) return jsonError(authCheck.error, authCheck.status);

  await submitCreatorApplication({
    uid,
    displayName: cleanText(body?.displayName, 120),
    creatorLinks: readCreatorLinks(body?.creatorLinks),
  });
  await deleteCacheByPrefix(`creator:${uid}:`);

  return NextResponse.json({ ok: true });
}

function cacheKey(uid: string, requestedPlatform: string) {
  return `creator:${uid}:dashboard:${
    requestedPlatform || DASHBOARD_CACHE_PLATFORM_FALLBACK
  }`;
}

function readCreatorLinks(value: unknown) {
  return typeof value === "object" && value ? (value as Record<string, unknown>) : {};
}
