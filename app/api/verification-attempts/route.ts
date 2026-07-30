import { NextResponse } from "next/server";
import { requireOwnerAdmin } from "../../../lib/admin/adminAuth";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import { rejectSuspiciousRequest } from "../../../lib/security";
import { cleanPlainText } from "../../../lib/security/xss";
import { verifyAuthRequest } from "../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 240) {
  return cleanPlainText(value, maxLength);
}

function serializeDoc(doc: Record<string, unknown>) {
  return {
    ...doc,
    id: doc._id?.toString(),
    _id: undefined,
    createdAt:
      doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
  };
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json({ attempts: [], configured: false });
  }
  const params = new URL(request.url).searchParams;
  if (params.get("admin") !== "1") {
    return NextResponse.json({ error: "Admin yetkisi gerekli." }, { status: 403 });
  }
  const admin = await requireOwnerAdmin(request);
  if (!admin.ok) return admin.response;

  const db = await getMongoDb();
  const attempts = await db
    .collection("verification_attempts")
    .find({})
    .sort({ createdAt: -1 })
    .limit(80)
    .maxTimeMS(1600)
    .toArray();

  return NextResponse.json({
    configured: true,
    attempts: attempts.map(serializeDoc),
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const blocked = rejectSuspiciousRequest(request, body);
  if (blocked) return blocked;
  if (!hasMongoConfig()) {
    return NextResponse.json({ ok: true, configured: false });
  }

  const uid = cleanText(body?.uid, 160);
  const displayName = cleanText(body?.displayName, 120);
  const event = cleanText(body?.event, 40);
  if (!uid || !event) {
    return NextResponse.json({ error: "uid ve event gerekli." }, { status: 400 });
  }
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const db = await getMongoDb();
  await db.collection("verification_attempts").insertOne({
    uid,
    displayName,
    event,
    questionId: cleanText(body?.questionId, 80) || undefined,
    skill: cleanText(body?.skill, 60) || undefined,
    kind: cleanText(body?.kind, 40) || undefined,
    answer: body?.answer,
    correct: typeof body?.correct === "boolean" ? body.correct : undefined,
    score: typeof body?.score === "number" ? body.score : undefined,
    total: typeof body?.total === "number" ? body.total : undefined,
    durationMs: typeof body?.durationMs === "number" ? body.durationMs : undefined,
    interactions: Array.isArray(body?.interactions)
      ? body.interactions.slice(0, 40)
      : undefined,
    createdAt: new Date(),
  });

  return NextResponse.json({ ok: true, configured: true });
}
