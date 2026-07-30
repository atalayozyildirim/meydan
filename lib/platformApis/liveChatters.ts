import {
  getConnectedProvider,
  getValidProviderAccessToken,
} from "./platformConnections";
import { getStudioLiveChatters } from "../studio/studioLiveState";

export type LiveChatter = {
  id?: string;
  viewerName: string;
  source: "twitch_api" | "recent_chat";
  lastSeenAt?: string;
};

const LIVE_CHATTER_RESPONSE_LIMIT = 250;

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function buildLiveChatterPayload(
  source: LiveChatter["source"],
  label: string,
  chatters: LiveChatter[],
) {
  const visibleChatters = chatters.slice(0, LIVE_CHATTER_RESPONSE_LIMIT);
  return {
    source,
    label,
    total: chatters.length,
    visible: visibleChatters.length,
    limited: visibleChatters.length < chatters.length,
    chatters: visibleChatters,
  };
}

function fetchWithTimeout(url: string | URL, init: RequestInit, timeoutMs = 3500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timeout);
  });
}

export async function fetchTwitchLiveChatters(uid: string): Promise<LiveChatter[]> {
  const connection = await getConnectedProvider(uid, "twitch");
  if (!connection) return [];
  const clientId = process.env.TWITCH_CLIENT_ID?.trim();
  if (!clientId) return [];

  const token = await getValidProviderAccessToken(connection);
  const url = new URL("https://api.twitch.tv/helix/chat/chatters");
  url.searchParams.set("broadcaster_id", connection.providerUserId);
  url.searchParams.set("moderator_id", connection.providerUserId);
  url.searchParams.set("first", "1000");

  const response = await fetchWithTimeout(url, {
    headers: {
      "Client-Id": clientId,
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  if (!response.ok) return [];

  const payload = (await response.json().catch(() => null)) as {
    data?: Array<{ user_id?: string; user_login?: string; user_name?: string }>;
  } | null;

  return (payload?.data ?? [])
    .map((item) => ({
      id: cleanText(item.user_id, 80),
      viewerName: cleanText(item.user_name || item.user_login, 120),
      source: "twitch_api" as const,
    }))
    .filter((item) => item.viewerName);
}

export async function fetchRecentActiveChatters(
  uid: string,
  windowMinutes = 10,
  platformId?: string,
): Promise<LiveChatter[]> {
  return getStudioLiveChatters(uid, windowMinutes, platformId);
}

export async function resolveLiveChatters(uid: string, platformId: string) {
  if (platformId === "twitch") {
    const twitchChatters = await fetchTwitchLiveChatters(uid).catch(() => []);
    if (twitchChatters.length) {
      return buildLiveChatterPayload(
        "twitch_api",
        "Twitch canlı chatters",
        twitchChatters,
      );
    }
  }

  const recent = await fetchRecentActiveChatters(uid, 10, platformId).catch(() => []);
  return buildLiveChatterPayload(
    "recent_chat",
    platformId === "kick" ? "Kick aktif chatters" : "Aktif chatters",
    recent,
  );
}
