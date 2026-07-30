import { NextResponse } from "next/server";
import { isAdminAuth } from "../../../../lib/admin/adminAuth";
import { hasMongoConfig } from "../../../../lib/db/mongodb";
import { verifyAuthToken } from "../../../../lib/server/serverAuth";
import { getKickDashboardData } from "../../../../src/modules/analytics/analytics.service";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) return jsonError("Dashboard icin MongoDB gerekli.", 503);

  const params = new URL(request.url).searchParams;
  const requestedCreatorId = cleanText(params.get("creatorId"));
  const auth = await verifyAuthToken(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  const creatorId = requestedCreatorId || auth.uid;
  if (creatorId !== auth.uid && !(await isAdminAuth(auth))) {
    return jsonError("Bu dashboard verisini gorme yetkin yok.", 403);
  }

  try {
    return NextResponse.json(await getKickDashboardData(creatorId));
  } catch (error) {
    console.error("kick dashboard failed", error);
    return jsonError("Dashboard verisi su anda yuklenemedi.", 500);
  }
}
