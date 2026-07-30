import type WebSocketType from "ws";
import { getMongoDb } from "../db/mongodb";
import {
  decryptConnectionAccessToken,
  getConnectedProvider,
  type PlatformConnection,
} from "../platformApis/platformConnections";
import {
  getProviderChatRuntime,
  type ProviderChatRuntime,
} from "./providerChatRuntimeStore";
import { cleanText, parseJsonRecord } from "./shared";
import { setProviderChatRuntime } from "./status";
import type {
  KickChannelInfo,
  KickChatPayload,
  KickPusherEnvelope,
  KickRuntimeConnection,
} from "./types";

let cachedKickAppToken: { token: string; expiresAt: number } | null = null;
const recentKickMessageKeys = new Map<string, number>();

export async function fetchKickChannelInfo(
  slug: string,
): Promise<KickChannelInfo | null> {
  const cleanSlug = slug.replace(/^@+/, "").trim().slice(0, 80);
  if (!cleanSlug) return null;

  const urls = [
    `https://kick.com/api/v2/channels/${encodeURIComponent(cleanSlug)}`,
    `https://kick.com/api/v2/channels/${encodeURIComponent(cleanSlug)}/chatroom`,
    `https://kick.com/api/v1/channels/${encodeURIComponent(cleanSlug)}`,
  ];
  let lastStatus = "";
  for (const url of urls) {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Meydan-Studio/1.0",
        Referer: `https://kick.com/${encodeURIComponent(cleanSlug)}`,
      },
      cache: "no-store",
    });
    if (!response.ok) {
      lastStatus = `${response.status}`;
      continue;
    }
    const payload = (await response.json().catch(() => null)) as KickChannelInfo | null;
    if (payload) return payload;
  }
  throw new Error(`Kick chatroom okunamadi${lastStatus ? ` (${lastStatus})` : ""}.`);
}

export async function getKickAppAccessToken() {
  const clientId = process.env.KICK_CLIENT_ID?.trim();
  const clientSecret = process.env.KICK_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return "";
  if (cachedKickAppToken && cachedKickAppToken.expiresAt > Date.now() + 60_000) {
    return cachedKickAppToken.token;
  }

  const response = await fetch("https://id.kick.com/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      "User-Agent": "Meydan-Studio/1.0",
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }),
    cache: "no-store",
  });
  if (!response.ok) return "";
  const payload = (await response.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
  } | null;
  const token = cleanText(payload?.access_token, 2000);
  if (!token) return "";
  cachedKickAppToken = {
    token,
    expiresAt:
      Date.now() + Math.max(60, Number(payload?.expires_in ?? 3600) - 60) * 1000,
  };
  return token;
}

export function extractKickAssetChannelId(url: unknown) {
  const text = cleanText(url, 500);
  return cleanText(text.match(/\/channel\/(\d+)\//)?.[1], 40);
}

export async function fetchKickOfficialChannelInfo(
  slug: string,
  userAccessToken?: string,
  broadcasterUserId?: string,
) {
  const cleanSlug = slug.replace(/^@+/, "").trim().slice(0, 80);
  const cleanBroadcasterUserId = cleanText(broadcasterUserId, 80);
  if (!cleanSlug && !cleanBroadcasterUserId) return null;
  const token = userAccessToken || (await getKickAppAccessToken());
  if (!token) return null;

  const urls: URL[] = [];
  if (cleanBroadcasterUserId) {
    const byBroadcasterId = new URL("https://api.kick.com/public/v1/channels");
    byBroadcasterId.searchParams.append("broadcaster_user_id", cleanBroadcasterUserId);
    urls.push(byBroadcasterId);
  }
  if (cleanSlug) {
    const bySlug = new URL("https://api.kick.com/public/v1/channels");
    bySlug.searchParams.append("slug", cleanSlug.slice(0, 25));
    urls.push(bySlug);
  }

  for (const url of urls) {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "Meydan-Studio/1.0",
      },
      cache: "no-store",
    });
    if (!response.ok) continue;
    const payload = (await response.json().catch(() => null)) as {
      data?: KickChannelInfo[];
    } | null;
    const channel = payload?.data?.[0] ?? null;
    if (channel) return channel;
  }

  return null;
}

export function readKickChannelIds(info: KickChannelInfo | null) {
  const record = (info ?? {}) as Record<string, unknown>;
  const chatroom =
    typeof record.chatroom === "object" && record.chatroom
      ? (record.chatroom as Record<string, unknown>)
      : record;
  const chatroomId = cleanText(
    chatroom.id ??
      record.chatroom_id ??
      record.chatroomId ??
      chatroom.chatroom_id ??
      chatroom.chatroomId,
    40,
  );
  const channelId = cleanText(
    record.id ??
      record.broadcaster_user_id ??
      record.channel_id ??
      record.channelId ??
      record.user_id ??
      chatroom.channel_id ??
      chatroom.channelId,
    40,
  );
  return { chatroomId, channelId };
}

export function uniqueClean(values: Array<unknown>) {
  return Array.from(
    new Set(values.map((value) => cleanText(value, 40)).filter(Boolean)),
  );
}

export function readCandidateIds(input: {
  connection: KickRuntimeConnection;
  runtime?: ProviderChatRuntime | null;
  internalInfo?: KickChannelInfo | null;
  officialInfo?: KickChannelInfo | null;
}) {
  const internal = readKickChannelIds(input.internalInfo ?? null);
  const official = readKickChannelIds(input.officialInfo ?? null);
  const assetChannelId = extractKickAssetChannelId(input.officialInfo?.banner_picture);
  const candidates = uniqueClean([
    input.connection.chatroomId,
    input.runtime?.chatroomId,
    internal.chatroomId,
    input.connection.kickChannelId,
    input.runtime?.kickChannelId,
    internal.channelId,
    official.channelId,
    input.connection.providerUserId,
    assetChannelId,
    ...(input.runtime?.channelCandidates ?? []),
  ]);
  const chatroomId = cleanText(
    input.connection.chatroomId ||
      input.runtime?.chatroomId ||
      internal.chatroomId ||
      candidates[0],
    40,
  );
  const channelId = cleanText(
    input.connection.kickChannelId ||
      input.runtime?.kickChannelId ||
      internal.channelId ||
      official.channelId ||
      assetChannelId ||
      candidates[1] ||
      candidates[0],
    40,
  );
  return { chatroomId, channelId, candidates };
}

export async function getKickRuntimeConnection(
  uid: string,
): Promise<KickRuntimeConnection | null> {
  const connection = await getConnectedProvider(uid, "kick");
  if (connection) {
    return {
      uid: connection.uid,
      provider: "kick",
      providerUserId: connection.providerUserId,
      login: connection.login,
      chatroomId: connection.chatroomId,
      kickChannelId: connection.kickChannelId,
      chatRuntime: connection.chatRuntime,
      accessToken: connection.accessToken,
    };
  }

  const db = await getMongoDb();
  const profile = (await db
    .collection("profiles")
    .findOne({ uid }, { projection: { creatorLinks: 1 } })) as {
    creatorLinks?: { kickUsername?: string };
  } | null;
  const login = cleanText(profile?.creatorLinks?.kickUsername, 80).replace(/^@+/, "");
  if (!login) return null;
  return {
    uid,
    provider: "kick",
    providerUserId: "",
    login,
    chatroomId: "",
    kickChannelId: "",
    chatRuntime: undefined,
  };
}

export async function resolveKickChatroom(connection: KickRuntimeConnection) {
  const login = connection.login.replace(/^@+/, "").toLowerCase();
  const runtime = await getProviderChatRuntime(connection.uid, "kick").catch(
    () => null,
  );
  const storedCandidates = uniqueClean([
    connection.chatroomId,
    connection.kickChannelId,
    runtime?.chatroomId,
    runtime?.kickChannelId,
    ...(runtime?.channelCandidates ?? []),
  ]);
  if (storedCandidates.length) {
    return {
      chatroomId: cleanText(
        connection.chatroomId || runtime?.chatroomId || storedCandidates[0],
        40,
      ),
      channelId: cleanText(
        connection.kickChannelId ||
          runtime?.kickChannelId ||
          storedCandidates[1] ||
          storedCandidates[0],
        40,
      ),
      candidates: storedCandidates,
      login,
    };
  }

  await setProviderChatRuntime(connection.uid, "kick", {
    status: "resolving",
    login,
  });
  const userToken = connection.accessToken
    ? decryptConnectionAccessToken(connection as PlatformConnection)
    : "";
  const [officialInfo, internalInfo] = await Promise.all([
    fetchKickOfficialChannelInfo(login, userToken, connection.providerUserId).catch(
      () => null,
    ),
    fetchKickChannelInfo(login).catch(() => null),
  ]);
  const { chatroomId, channelId, candidates } = readCandidateIds({
    connection,
    runtime,
    internalInfo,
    officialInfo,
  });
  if (!candidates.length) throw new Error("Kick kanal id/chatroom id bulunamadi.");

  await setProviderChatRuntime(connection.uid, "kick", {
    status: "resolving",
    login,
    chatroomId,
    kickChannelId: channelId || undefined,
    channelCandidates: candidates,
  });

  await getMongoDb()
    .then((db) =>
      db.collection("platform_connections").updateOne(
        { uid: connection.uid, provider: "kick" },
        {
          $set: {
            chatroomId,
            kickChannelId: channelId || undefined,
            updatedAt: new Date(),
          },
        },
      ),
    )
    .catch(() => null);

  return { chatroomId, channelId, candidates, login };
}

export function parseKickChatPayload(rawData: unknown): KickChatPayload | null {
  try {
    return parseJsonRecord(rawData) as KickChatPayload | null;
  } catch {
    return null;
  }
}

export function extractKickChatMessage(payload: KickChatPayload) {
  const messageBody =
    typeof payload.message === "object" && payload.message
      ? payload.message.content || payload.message.text
      : payload.message;
  const sender = payload.sender ?? payload.user;
  const viewerName = cleanText(sender?.username || sender?.name || sender?.slug, 120);
  const message = cleanText(payload.content || messageBody, 500);
  const externalId = cleanText(payload.id ?? payload.message_id, 120);
  const createdAt = payload.created_at ? new Date(payload.created_at) : undefined;
  if (!viewerName || !message) return null;
  return {
    viewerName,
    message,
    externalId,
    createdAt: createdAt && !Number.isNaN(createdAt.getTime()) ? createdAt : undefined,
  };
}

export function subscribeKickPusher(socket: WebSocketType, channel: string) {
  socket.send(
    JSON.stringify({
      event: "pusher:subscribe",
      data: { auth: "", channel },
    }),
  );
}

export function safeEventName(value: unknown) {
  return cleanText(value, 120).replace(/[^\w:.\-\\]/g, "");
}

export function eventLooksLikeKickChat(
  envelope: KickPusherEnvelope,
  payload: KickChatPayload | null,
) {
  const eventName = envelope.event ?? "";
  if (/ChatMessageEvent|chat\.message\.sent|MessageSent/i.test(eventName)) return true;
  return Boolean(payload?.content && (payload.sender || payload.user));
}

export function shouldSkipKickMessage(
  uid: string,
  message: ReturnType<typeof extractKickChatMessage>,
) {
  if (!message) return true;
  const now = Date.now();
  for (const [key, seenAt] of recentKickMessageKeys) {
    if (now - seenAt > 30_000) recentKickMessageKeys.delete(key);
  }
  const messageTime = message.createdAt?.getTime() ?? now;
  const key = [
    uid,
    message.externalId ||
      `${message.viewerName.toLocaleLowerCase("tr-TR")}:${message.message}:${Math.floor(messageTime / 1000)}`,
  ].join(":");
  if (recentKickMessageKeys.has(key)) return true;
  recentKickMessageKeys.set(key, now);
  return false;
}
