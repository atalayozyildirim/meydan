import { NextResponse } from "next/server";
import { getMongoDb, hasMongoConfig } from "../../../../lib/db/mongodb";

function cleanText(value: unknown, maxLength = 240) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST(request: Request) {
  const secret = process.env.SECURITY_EVENT_SECRET;
  if (!secret || request.headers.get("x-security-event-secret") !== secret) {
    return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  }
  if (!hasMongoConfig()) return NextResponse.json({ ok: true, configured: false });

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const db = await getMongoDb();
  await db.collection("security_events").insertOne({
    type: cleanText(body?.type, 80) || "security_event",
    ip: cleanText(body?.ip, 120) || undefined,
    path: cleanText(body?.path, 300) || undefined,
    reason: cleanText(body?.reason, 160) || undefined,
    createdAt: new Date(),
  });
  return NextResponse.json({ ok: true });
}
