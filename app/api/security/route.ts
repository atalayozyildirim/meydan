import { NextResponse } from "next/server";
import { requireOwnerAdmin } from "../../../lib/admin/adminAuth";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";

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

async function safeCount(
  collection: ReturnType<Awaited<ReturnType<typeof getMongoDb>>["collection"]>,
  filter: Record<string, unknown>,
) {
  try {
    return await collection.countDocuments(filter, { maxTimeMS: 1200 });
  } catch {
    return 0;
  }
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Guvenlik paneli icin MongoDB gerekli." },
      { status: 503 },
    );
  }
  if (new URL(request.url).searchParams.get("admin") !== "1") {
    return NextResponse.json({ error: "Admin yetkisi gerekli." }, { status: 403 });
  }
  const admin = await requireOwnerAdmin(request);
  if (!admin.ok) return admin.response;

  const db = await getMongoDb();
  const since = new Date(Date.now() - 24 * 60 * 60_000);
  const platformLogs = db.collection("platform_logs");
  const securityEventsCollection = db.collection("security_events");
  const [auditLogs, securityEvents, failedCount, fraudCount, vpnCount] =
    await Promise.all([
      platformLogs
        .find({
          $or: [
            { status: { $in: ["blocked", "failure", "pending"] } },
            {
              action: {
                $in: [
                  "fire.fraud_signal",
                  "profile.identity_submit",
                  "profile.identity_review",
                ],
              },
            },
          ],
        })
        .sort({ createdAt: -1 })
        .limit(100)
        .maxTimeMS(1600)
        .toArray(),
      securityEventsCollection
        .find({})
        .sort({ createdAt: -1 })
        .limit(100)
        .maxTimeMS(1600)
        .toArray(),
      safeCount(platformLogs, {
        status: "failure",
        createdAt: { $gte: since },
      }),
      safeCount(platformLogs, {
        action: "fire.fraud_signal",
        createdAt: { $gte: since },
      }),
      safeCount(securityEventsCollection, {
        type: "vpn_block",
        createdAt: { $gte: since },
      }),
    ]);

  return NextResponse.json({
    summary: { failedCount, fraudCount, vpnCount },
    auditLogs: auditLogs.map(serializeDoc),
    securityEvents: securityEvents.map(serializeDoc),
  });
}
