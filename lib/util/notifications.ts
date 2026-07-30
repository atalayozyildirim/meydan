import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { cleanPlainText } from "../security/xss";

export type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  body: string;
  href?: string;
  metadata?: Record<string, unknown>;
};

export type NotificationRecord = NotificationInput & {
  id?: string;
  readAt?: string | null;
  createdAt: string;
};

type NotificationListener = (notification: NotificationRecord) => void;

const listenersByUser = new Map<string, Set<NotificationListener>>();
const localNotifications: NotificationRecord[] = [];
const MAX_LOCAL_NOTIFICATIONS = 300;

function cleanText(value: unknown, maxLength = 240) {
  return cleanPlainText(value, maxLength);
}

function emitNotification(notification: NotificationRecord) {
  const listeners = listenersByUser.get(notification.userId);
  if (!listeners?.size) return;
  listeners.forEach((listener) => listener(notification));
}

function rememberLocalNotification(notification: NotificationRecord) {
  localNotifications.unshift(notification);
  if (localNotifications.length > MAX_LOCAL_NOTIFICATIONS) {
    localNotifications.splice(MAX_LOCAL_NOTIFICATIONS);
  }
}

export function listLocalNotifications(userId: string, limit = 30) {
  const safeUserId = cleanText(userId, 160);
  if (!safeUserId) return { notifications: [], unreadCount: 0 };

  const notifications = localNotifications
    .filter((notification) => notification.userId === safeUserId)
    .slice(0, Math.min(Math.max(limit, 1), 100));

  return {
    notifications,
    unreadCount: localNotifications.filter(
      (notification) => notification.userId === safeUserId && !notification.readAt,
    ).length,
  };
}

export function markLocalNotificationsRead(userId: string, id?: string) {
  const safeUserId = cleanText(userId, 160);
  const safeId = cleanText(id, 80);
  if (!safeUserId) return;
  const readAt = new Date().toISOString();

  localNotifications.forEach((notification) => {
    if (notification.userId !== safeUserId) return;
    if (safeId && notification.id !== safeId) return;
    notification.readAt = notification.readAt ?? readAt;
  });
}

export function subscribeNotifications(userId: string, listener: NotificationListener) {
  const safeUserId = cleanText(userId, 160);
  if (!safeUserId) return () => undefined;
  const listeners = listenersByUser.get(safeUserId) ?? new Set<NotificationListener>();
  listeners.add(listener);
  listenersByUser.set(safeUserId, listeners);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) listenersByUser.delete(safeUserId);
  };
}

export async function createNotification(input: NotificationInput) {
  const now = new Date();
  const notification = {
    userId: cleanText(input.userId, 160),
    type: cleanText(input.type, 80),
    title: cleanText(input.title, 120),
    body: cleanText(input.body, 500),
    href: cleanText(input.href, 500) || undefined,
    metadata: input.metadata,
    readAt: null,
    createdAt: now,
  };

  if (!notification.userId || !notification.title || !notification.body) return;

  const fallbackNotification: NotificationRecord = {
    ...notification,
    id: crypto.randomUUID(),
    createdAt: now.toISOString(),
  };

  if (!hasMongoConfig()) {
    rememberLocalNotification(fallbackNotification);
    emitNotification(fallbackNotification);
    return;
  }

  try {
    const db = await getMongoDb();
    const result = await db.collection("notifications").insertOne(notification);
    const savedNotification = {
      ...notification,
      id: result.insertedId.toString(),
      createdAt: now.toISOString(),
    };
    rememberLocalNotification(savedNotification);
    // Notification stream DB poll'u beklemeden ayni Node process'indeki client'a
    // yeni bildirimi aninda iter; SSE baglantisi yoksa normal DB kaydi yeterlidir.
    emitNotification(savedNotification);
  } catch {
    rememberLocalNotification(fallbackNotification);
    emitNotification(fallbackNotification);
  }
}
