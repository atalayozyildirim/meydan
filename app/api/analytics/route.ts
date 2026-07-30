import { NextResponse } from "next/server";
import { requireOwnerAdmin } from "../../../lib/admin/adminAuth";
import {
  getAiDatabase,
  hasAiDatabaseConfig,
  writeAnalyticsEvent,
} from "../../../lib/db/aiDatabase";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../lib/security";
import { verifyAuthToken } from "../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function cleanMetadata(value: unknown) {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !/secret|token|password|authorization|key/i.test(key))
      .slice(0, 40),
  );
}

function serializeDate(value: unknown) {
  return value instanceof Date ? value.toISOString() : value;
}

function serializeDoc(doc: Record<string, unknown>) {
  return {
    ...doc,
    id: doc._id?.toString(),
    _id: undefined,
    createdAt: serializeDate(doc.createdAt),
  };
}

export async function GET(request: Request) {
  if (!hasAiDatabaseConfig()) {
    return NextResponse.json(
      { error: "AI analytics database is not configured." },
      { status: 503 },
    );
  }
  if (new URL(request.url).searchParams.get("admin") !== "1") {
    return NextResponse.json({ error: "Admin yetkisi gerekli." }, { status: 403 });
  }
  const admin = await requireOwnerAdmin(request);
  if (!admin.ok) return admin.response;

  const db = await getAiDatabase();
  const events = await db
    .collection("analytics_events")
    .find({})
    .sort({ createdAt: -1 })
    .limit(100)
    .maxTimeMS(1600)
    .toArray();

  return NextResponse.json({
    configured: true,
    events: events.map(serializeDoc),
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const blocked = checkRateLimit({
    key: `analytics:${getClientIp(request)}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (blocked) return blocked;

  const auth = await verifyAuthToken(request);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!hasAiDatabaseConfig()) {
    return NextResponse.json(
      { error: "AI analytics database is not configured." },
      { status: 503 },
    );
  }

  const event = cleanText(body?.event, 120);
  if (!event)
    return NextResponse.json({ error: "Analytics event gerekli." }, { status: 400 });

  await writeAnalyticsEvent({
    event,
    actorId: auth.uid,
    targetId: cleanText(body?.targetId, 160) || undefined,
    source: cleanText(body?.source, 80) || "client",
    metadata: cleanMetadata(body?.metadata),
  });

  return NextResponse.json({ ok: true });
}
