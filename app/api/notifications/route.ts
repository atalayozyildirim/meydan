import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import {
  listLocalNotifications,
  markLocalNotificationsRead,
  subscribeNotifications,
} from "../../../lib/util/notifications";
import { verifyAuthRequest } from "../../../lib/server/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

const notificationListCache = new Map<
  string,
  {
    expiresAt: number;
    payload: { notifications: unknown[]; unreadCount: number };
  }
>();
const NOTIFICATION_LIST_TTL_MS = 8_000;

function getCachedNotificationList(uid: string) {
  const cached = notificationListCache.get(uid);
  if (!cached || cached.expiresAt <= Date.now()) {
    if (cached) notificationListCache.delete(uid);
    return null;
  }
  return cached.payload;
}

function setCachedNotificationList(
  uid: string,
  payload: { notifications: unknown[]; unreadCount: number },
) {
  notificationListCache.set(uid, {
    expiresAt: Date.now() + NOTIFICATION_LIST_TTL_MS,
    payload,
  });
  if (notificationListCache.size > 500) {
    const firstKey = notificationListCache.keys().next().value;
    if (firstKey) notificationListCache.delete(firstKey);
  }
}

function serializeDoc(doc: Record<string, unknown>) {
  return {
    ...doc,
    id: doc._id?.toString(),
    _id: undefined,
    createdAt:
      doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    readAt: doc.readAt instanceof Date ? doc.readAt.toISOString() : doc.readAt,
  };
}

function isTransientMongoError(error: unknown) {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLocaleLowerCase("en-US");
  return (
    message.includes("server selection") ||
    message.includes("tlsv1 alert") ||
    message.includes("replicasetnoprimary") ||
    message.includes("network") ||
    message.includes("timed out")
  );
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const uid = cleanText(params.get("uid"), 160);
  if (!uid)
    return NextResponse.json({ error: "Kullanici id gerekli." }, { status: 400 });
  const authCheck = await verifyAuthRequest(request, uid, {
    allowQueryToken: params.get("stream") === "1",
  });
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  if (params.get("stream") === "1") {
    const encoder = new TextEncoder();
    let cleanup: () => void = () => undefined;
    const stream = new ReadableStream({
      start(controller) {
        let closed = false;
        let unsubscribe: () => void = () => undefined;
        let heartbeat: ReturnType<typeof setInterval> | null = null;
        let expires: ReturnType<typeof setTimeout> | null = null;
        const close = () => {
          if (closed) return;
          closed = true;
          if (heartbeat) clearInterval(heartbeat);
          if (expires) clearTimeout(expires);
          request.signal.removeEventListener("abort", close);
          unsubscribe();
          try {
            controller.close();
          } catch {
            // The client may have already closed the EventSource.
          }
        };
        const send = (event: string, data: unknown) => {
          if (closed) return;
          try {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
            );
          } catch {
            close();
          }
        };
        cleanup = close;
        request.signal.addEventListener("abort", close, { once: true });
        send("ready", { ok: true });
        unsubscribe = subscribeNotifications(uid, (notification) => {
          send("notification", notification);
        });
        // SSE proxy'lerinin baglantiyi bos sanip kapatmamasi icin nabiz atiyoruz.
        heartbeat = setInterval(() => send("ping", { at: Date.now() }), 25_000);
        // EventSource otomatik yeniden baglanir; sureli kapatma dev/proxy tarafinda
        // biriken uzun omurlu request'lerin controller/timer tutmasini engeller.
        expires = setTimeout(close, 115_000);
      },
      cancel() {
        cleanup();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  }

  if (!hasMongoConfig()) {
    return NextResponse.json({
      configured: false,
      ...listLocalNotifications(uid),
    });
  }

  const cachedNotifications = getCachedNotificationList(uid);
  if (cachedNotifications) return NextResponse.json(cachedNotifications);

  let notifications: Record<string, unknown>[];
  let unreadCount = 0;
  try {
    const db = await getMongoDb();
    const collection = db.collection("notifications");
    [notifications, unreadCount] = await Promise.all([
      collection
        .find({ userId: uid })
        .sort({ createdAt: -1 })
        .limit(30)
        .maxTimeMS(3000)
        .toArray(),
      collection.countDocuments(
        {
          userId: uid,
          $or: [{ readAt: null }, { readAt: { $exists: false } }],
        },
        { maxTimeMS: 1200 },
      ),
    ]);
  } catch (error) {
    if (!isTransientMongoError(error)) throw error;
    const localFallback = listLocalNotifications(uid);
    return NextResponse.json({
      ...localFallback,
      transient: true,
      error: "Bildirim servisi gecici olarak yavas.",
    });
  }

  const payload = {
    notifications: notifications.map(serializeDoc),
    unreadCount,
  };
  setCachedNotificationList(uid, payload);
  return NextResponse.json(payload);
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const uid = cleanText(body?.uid, 160);
  const id = cleanText(body?.id, 80);
  if (!uid)
    return NextResponse.json({ error: "Kullanici id gerekli." }, { status: 400 });
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  if (!hasMongoConfig()) {
    markLocalNotificationsRead(uid, id);
    notificationListCache.delete(uid);
    return NextResponse.json({ configured: false, ok: true });
  }

  const db = await getMongoDb();
  const filter =
    id && ObjectId.isValid(id)
      ? { _id: new ObjectId(id), userId: uid }
      : {
          userId: uid,
          $or: [{ readAt: null }, { readAt: { $exists: false } }],
        };

  await db
    .collection("notifications")
    .updateMany(filter, { $set: { readAt: new Date() } });
  notificationListCache.delete(uid);
  return NextResponse.json({ ok: true });
}
