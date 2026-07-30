import { createRequire } from "node:module";
import type WebSocketType from "ws";
import { getMongoDb } from "../db/mongodb";
import { saveKickChatMessage } from "../platformApis/kickChat";
import {
  decryptConnectionAccessToken,
  getConnectedProvider,
  type PlatformConnection,
} from "../platformApis/platformConnections";
import {
  eventLooksLikeKickChat,
  extractKickChatMessage,
  getKickRuntimeConnection,
  parseKickChatPayload,
  resolveKickChatroom,
  safeEventName,
  shouldSkipKickMessage,
  subscribeKickPusher,
  uniqueClean,
} from "./kick";
import { cleanText, getKickPusherUrl, socketKey } from "./shared";
import {
  markProviderRuntimeConnected,
  markProviderRuntimeError,
  setProviderChatRuntime,
} from "./status";
import { parseTwitchPrivmsg } from "./twitch";
import type { KickPusherEnvelope } from "./types";

process.env.WS_NO_BUFFER_UTIL = "1";

const require = createRequire(import.meta.url);
const WebSocket = require("ws") as typeof WebSocketType;

const activeSockets = new Map<string, WebSocketType>();
let bootstrapped = false;

export async function ensureTwitchChatListener(uid: string) {
  const connection = await getConnectedProvider(uid, "twitch");
  if (!connection) return false;
  const key = socketKey(connection);
  const current = activeSockets.get(key);
  if (
    current &&
    (current.readyState === WebSocket.OPEN ||
      current.readyState === WebSocket.CONNECTING)
  )
    return true;

  const token = decryptConnectionAccessToken(connection);
  const login = connection.login.toLowerCase();
  const socket = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
  activeSockets.set(key, socket);

  socket.on("open", () => {
    void markProviderRuntimeConnected(uid, "twitch");
    socket.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
    socket.send(`PASS oauth:${token}`);
    socket.send(`NICK ${login}`);
    socket.send(`JOIN #${login}`);
  });

  socket.on("message", (raw) => {
    const lines = raw.toString().split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      if (line.startsWith("PING")) {
        socket.send("PONG :tmi.twitch.tv");
        continue;
      }
      const parsed = parseTwitchPrivmsg(line);
      if (!parsed) continue;
      void saveKickChatMessage({
        creatorId: connection.uid,
        kickChannel: login,
        viewerName: parsed.viewerName,
        message: parsed.message,
        externalId: parsed.externalId,
        createdAt: parsed.createdAt,
        platform: "twitch",
        eventType: "chat.message.sent",
      });
    }
  });

  socket.on("close", () => {
    activeSockets.delete(key);
    setTimeout(() => void ensureTwitchChatListener(uid).catch(() => null), 5000);
  });

  socket.on("error", async (error) => {
    await markProviderRuntimeError(uid, "twitch", error.message);
  });

  return true;
}

export async function ensureKickChatListener(uid: string) {
  const connection = await getKickRuntimeConnection(uid);
  if (!connection) return false;
  const key = socketKey(connection);
  const current = activeSockets.get(key);
  if (
    current &&
    (current.readyState === WebSocket.OPEN ||
      current.readyState === WebSocket.CONNECTING)
  )
    return true;

  let chatroomId = "";
  let channelId = "";
  let login = "";
  let candidates: string[] = [];
  try {
    const resolved = await resolveKickChatroom(connection);
    chatroomId = resolved.chatroomId;
    channelId = resolved.channelId;
    login = resolved.login;
    candidates = resolved.candidates;
  } catch (error) {
    await markProviderRuntimeError(
      uid,
      "kick",
      error instanceof Error ? error.message : "Kick chatroom cozumlenemedi.",
    );
    return false;
  }

  await setProviderChatRuntime(uid, "kick", {
    status: "connecting",
    login,
    chatroomId,
    kickChannelId: channelId || undefined,
    channelCandidates: candidates,
  });
  const socket = new WebSocket(getKickPusherUrl(), {
    origin: "https://kick.com",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Meydan-Studio/1.0",
    },
  });
  activeSockets.set(key, socket);
  let subscriptionsSent = false;
  const subscriptionChannels = Array.from(
    new Set(
      uniqueClean(candidates).flatMap((id) => [
        `chatrooms.${id}.v2`,
        `chatrooms.${id}`,
        `chatroom_${id}`,
        `channel.${id}`,
      ]),
    ),
  );
  const sendSubscriptions = () => {
    if (subscriptionsSent) return;
    subscriptionsSent = true;
    for (const channel of subscriptionChannels) subscribeKickPusher(socket, channel);
    void setProviderChatRuntime(uid, "kick", {
      status: "connecting",
      login,
      chatroomId,
      kickChannelId: channelId || undefined,
      channelCandidates: candidates,
      lastEvent: "pusher.subscribe.sent",
      lastEventAt: new Date(),
      lastError: "",
    });
  };

  socket.on("open", () => {
    void setProviderChatRuntime(uid, "kick", {
      status: "connecting",
      login,
      chatroomId,
      kickChannelId: channelId || undefined,
      channelCandidates: candidates,
      lastEvent: "socket.open",
      lastEventAt: new Date(),
      lastError: "",
    });
    setTimeout(sendSubscriptions, 1200);
  });

  socket.on("message", (raw) => {
    let envelope: KickPusherEnvelope;
    try {
      envelope = JSON.parse(raw.toString()) as KickPusherEnvelope;
    } catch {
      return;
    }

    if (envelope.event === "pusher:ping") {
      socket.send(JSON.stringify({ event: "pusher:pong", data: {} }));
      return;
    }
    if (envelope.event === "pusher:connection_established") {
      void setProviderChatRuntime(uid, "kick", {
        status: "connecting",
        login,
        chatroomId,
        kickChannelId: channelId || undefined,
        channelCandidates: candidates,
        lastEvent: "pusher.connection_established",
        lastEventAt: new Date(),
        lastError: "",
      });
      sendSubscriptions();
      return;
    }
    if (envelope.event === "pusher_internal:subscription_succeeded") {
      void setProviderChatRuntime(uid, "kick", {
        status: "subscribed",
        login,
        chatroomId,
        kickChannelId: channelId || undefined,
        channelCandidates: candidates,
        lastSubscribedChannel: cleanText(
          (envelope as KickPusherEnvelope & { channel?: string }).channel,
          120,
        ),
        lastEvent: "pusher.subscription_succeeded",
        lastEventAt: new Date(),
        lastError: "",
      });
      return;
    }
    const payload = parseKickChatPayload(envelope.data);
    if (
      envelope.event &&
      !envelope.event.startsWith("pusher:") &&
      !envelope.event.startsWith("pusher_internal:")
    ) {
      void setProviderChatRuntime(uid, "kick", {
        status: "subscribed",
        login,
        chatroomId,
        kickChannelId: channelId || undefined,
        channelCandidates: candidates,
        lastEvent: safeEventName(envelope.event),
        lastEventAt: new Date(),
        lastError: "",
      });
    }
    if (!eventLooksLikeKickChat(envelope, payload)) return;
    if (!payload) return;
    const parsed = extractKickChatMessage(payload);
    if (!parsed) return;
    if (shouldSkipKickMessage(uid, parsed)) return;
    void setProviderChatRuntime(uid, "kick", {
      status: "connected",
      login,
      chatroomId,
      kickChannelId: channelId || undefined,
      channelCandidates: candidates,
      lastEvent: safeEventName(envelope.event),
      lastEventAt: new Date(),
      lastMessageAt: parsed.createdAt ?? new Date(),
      lastError: "",
    });

    void saveKickChatMessage({
      creatorId: connection.uid,
      kickChannel: login,
      viewerName: parsed.viewerName,
      message: parsed.message,
      externalId: parsed.externalId,
      createdAt: parsed.createdAt,
      platform: "kick",
      eventType: "chat.message.sent",
    });
  });

  socket.on("close", () => {
    activeSockets.delete(key);
    void setProviderChatRuntime(uid, "kick", {
      status: "reconnecting",
      login,
      channelCandidates: candidates,
    });
    setTimeout(() => void ensureKickChatListener(uid).catch(() => null), 5000);
  });

  socket.on("error", async (error) => {
    await markProviderRuntimeError(uid, "kick", error.message);
  });

  return true;
}

export async function bootstrapProviderChatListeners() {
  if (bootstrapped) return;
  bootstrapped = true;
  const db = await getMongoDb();
  const connections = await db
    .collection<PlatformConnection>("platform_connections")
    .find(
      { provider: { $in: ["twitch", "kick"] }, status: "connected" },
      { projection: { uid: 1, provider: 1 } },
    )
    .toArray();
  await Promise.all(
    connections.map((connection) =>
      connection.provider === "kick"
        ? ensureKickChatListener(connection.uid)
        : ensureTwitchChatListener(connection.uid),
    ),
  );
}

export function closeProviderChatListener(uid: string, provider: "twitch" | "kick") {
  const key = `${provider}:${uid}`;
  const socket = activeSockets.get(key);
  if (socket) socket.close();
  activeSockets.delete(key);
}
