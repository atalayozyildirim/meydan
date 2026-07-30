import { NextResponse } from "next/server";
import { requireOwnerAdmin } from "../../../lib/admin/adminAuth";
import { cacheJson } from "../../../lib/cache/redis";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import { sendDirectFire } from "../../../lib/fire/fireService";
import { ApiError } from "../../../lib/feedService/feedService";
import { verifyAuthRequest } from "../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function serializeDate(value: unknown) {
  return value instanceof Date ? value.toISOString() : value;
}

function serializeDoc<T extends Record<string, unknown>>(doc: T) {
  return {
    ...doc,
    id: doc._id?.toString(),
    _id: undefined,
    createdAt: serializeDate(doc.createdAt),
    updatedAt: serializeDate(doc.updatedAt),
  };
}

async function sumTransactions(filter: Record<string, unknown>) {
  const db = await getMongoDb();
  const [result] = await db
    .collection("fire_transactions")
    .aggregate<{ total: number }>(
      [{ $match: filter }, { $group: { _id: null, total: { $sum: "$amount" } } }],
      { maxTimeMS: 1200 },
    )
    .toArray();
  return result?.total ?? 0;
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Fire loglari icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const params = new URL(request.url).searchParams;
  const admin = params.get("admin") === "1";
  const leaderboard = params.get("leaderboard") === "1";
  const exportCsv = params.get("export") === "csv";
  const uid = cleanText(params.get("uid"), 160);

  if (leaderboard) {
    const payload = await cacheJson("fire:leaderboard", 30, async () => {
      const db = await getMongoDb();
      const [receivedLeaders, sentLeaders] = await Promise.all([
        db
        .collection("fire_transactions")
        .aggregate(
          [
            { $match: { type: "send" } },
            {
              $group: {
                _id: "$receiverId",
                receivedFire: { $sum: "$amount" },
                count: { $sum: 1 },
              },
            },
            { $sort: { receivedFire: -1 } },
            { $limit: 20 },
          ],
          { maxTimeMS: 1600 },
        )
        .toArray(),
        db
          .collection("fire_transactions")
          .aggregate(
            [
              { $match: { type: "send" } },
              {
                $group: {
                  _id: "$senderId",
                  sentFire: { $sum: "$amount" },
                  count: { $sum: 1 },
                },
              },
              { $sort: { sentFire: -1 } },
              { $limit: 20 },
            ],
            { maxTimeMS: 1600 },
          )
          .toArray(),
      ]);
      const userIds = Array.from(
        new Set(
          [...receivedLeaders.map((item) => item._id), ...sentLeaders.map((item) => item._id)].filter(Boolean),
        ),
      );
      const profiles = userIds.length
        ? await db
            .collection("profiles")
            .find(
              { uid: { $in: userIds } },
              { projection: { uid: 1, displayName: 1, photoURL: 1 } },
            )
            .toArray()
        : [];
      const profilesById = new Map(profiles.map((item) => [item.uid, item]));
      const serializeLeader = (item: any, field: "receivedFire" | "sentFire") => ({
        userId: item._id,
        displayName: profilesById.get(item._id)?.displayName ?? item._id,
        photoURL: profilesById.get(item._id)?.photoURL,
        receivedFire: field === "receivedFire" ? item.receivedFire : 0,
        sentFire: field === "sentFire" ? item.sentFire : 0,
        count: item.count,
      });
      return {
        leaders: receivedLeaders.map((item) => serializeLeader(item, "receivedFire")),
        receivedLeaders: receivedLeaders.map((item) =>
          serializeLeader(item, "receivedFire"),
        ),
        sentLeaders: sentLeaders.map((item) => serializeLeader(item, "sentFire")),
      };
    });
    return NextResponse.json(payload);
  }

  if (admin) {
    const ownerAdmin = await requireOwnerAdmin(request);
    if (!ownerAdmin.ok) return ownerAdmin.response;

    const db = await getMongoDb();
    const [fireTransactions, withdrawalRequests, auditLogs] = await Promise.all([
      db
        .collection("fire_transactions")
        .find({})
        .sort({ createdAt: -1 })
        .limit(200)
        .maxTimeMS(1600)
        .toArray(),
      db
        .collection("withdrawal_requests")
        .find({})
        .sort({ createdAt: -1 })
        .limit(100)
        .maxTimeMS(1600)
        .toArray(),
      db
        .collection("platform_logs")
        .find({
          action: {
            $in: [
              "fire.send",
              "fire.withdraw",
              "fire.fraud_signal",
              "store.withdrawal",
            ],
          },
        })
        .sort({ createdAt: -1 })
        .limit(200)
        .maxTimeMS(1600)
        .toArray(),
    ]);

    if (exportCsv) {
      const rows = [
        "kind,id,senderId,receiverId,uid,type,status,amount,createdAt",
        ...fireTransactions.map((item) =>
          [
            "fire",
            item._id?.toString() ?? "",
            item.senderId ?? "",
            item.receiverId ?? "",
            "",
            item.type ?? "",
            "",
            item.amount ?? "",
            item.createdAt instanceof Date ? item.createdAt.toISOString() : "",
          ].join(","),
        ),
        ...withdrawalRequests.map((item) =>
          [
            "withdrawal",
            item._id?.toString() ?? "",
            "",
            "",
            item.uid ?? "",
            "withdrawal",
            item.status ?? "",
            item.amount ?? "",
            item.createdAt instanceof Date ? item.createdAt.toISOString() : "",
          ].join(","),
        ),
      ].join("\n");
      return new Response(rows, {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": "attachment; filename=fire-logs.csv",
        },
      });
    }

    return NextResponse.json({
      fireTransactions: fireTransactions.map(serializeDoc),
      withdrawalRequests: withdrawalRequests.map(serializeDoc),
      auditLogs: auditLogs.map(serializeDoc),
    });
  }

  if (!uid) {
    return NextResponse.json({ error: "Kullanici id gerekli." }, { status: 400 });
  }
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const payload = await cacheJson(`fire:user:${uid}`, 20, async () => {
    const db = await getMongoDb();
    const [sentFire, receivedFire, withdrawnFire, transactions] = await Promise.all([
      sumTransactions({ senderId: uid, type: "send" }),
      sumTransactions({ receiverId: uid, type: "send" }),
      sumTransactions({ senderId: uid, type: "withdraw" }),
      db
        .collection("fire_transactions")
        .find({
          $or: [{ senderId: uid }, { receiverId: uid }],
        })
        .sort({ createdAt: -1 })
        .limit(50)
        .maxTimeMS(1600)
        .toArray(),
    ]);

    return {
      summary: {
        sentFire,
        receivedFire,
        withdrawnFire,
      },
      transactions: transactions.map(serializeDoc),
    };
  });
  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const receiverId = cleanText(body?.receiverId);
  const senderId = cleanText(body?.senderId);
  const amount =
    typeof body?.amount === "number" || typeof body?.amount === "string"
      ? Number(body.amount)
      : undefined;
  const isAnonymous = body?.isAnonymous === true || body?.is_anonymous === true;
  const message = cleanText(body?.message, 120);

  try {
    const result = await sendDirectFire({
      receiverId,
      senderId,
      amount,
      isAnonymous,
      message,
      request,
    });
    return NextResponse.json(result);
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Fire gonderilemedi. Tekrar dene.",
      },
      { status },
    );
  }
}
