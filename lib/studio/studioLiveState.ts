import { randomUUID } from "node:crypto";
import {
  normalizeStreamPlatform,
  type StreamEventPlatform,
} from "../server/streamEvents";
import { cleanPlainText } from "../security/xss";

export type StudioLiveMessage = {
  id: string;
  creatorId: string;
  platform: StreamEventPlatform;
  kickChannel?: string;
  viewerName: string;
  message: string;
  command?: string;
  eventType?: string;
  giftCount?: number;
  giftAmount?: number;
  viewerCount?: number;
  createdAt: Date;
};

type ChatterState = {
  id: string;
  viewerName: string;
  messages: number;
  lastMessage: string;
  lastSeenAt: Date;
  platform: StreamEventPlatform;
};

type LiveState = {
  recentMessages: StudioLiveMessage[];
  chatters: Map<string, ChatterState>;
};

const MAX_RECENT_MESSAGES = 80;
const MAX_CHATTERS = 500;
const LIVE_WINDOW_MS = 6 * 60 * 60 * 1000;

const globalLiveState = globalThis as typeof globalThis & {
  __meydanStudioLiveState?: Map<string, LiveState>;
};

const liveStateByCreator =
  globalLiveState.__meydanStudioLiveState ?? new Map<string, LiveState>();

globalLiveState.__meydanStudioLiveState = liveStateByCreator;

function cleanText(value: unknown, maxLength = 240) {
  return cleanPlainText(value, maxLength);
}

function stateForCreator(creatorId: string) {
  const existing = liveStateByCreator.get(creatorId);
  if (existing) return existing;
  const next: LiveState = { recentMessages: [], chatters: new Map() };
  liveStateByCreator.set(creatorId, next);
  return next;
}

function pruneState(state: LiveState) {
  const threshold = Date.now() - LIVE_WINDOW_MS;
  state.recentMessages = state.recentMessages
    .filter((item) => item.createdAt.getTime() >= threshold)
    .slice(0, MAX_RECENT_MESSAGES);

  const chatters = [...state.chatters.values()]
    .filter((item) => item.lastSeenAt.getTime() >= threshold)
    .sort((first, second) => second.lastSeenAt.getTime() - first.lastSeenAt.getTime())
    .slice(0, MAX_CHATTERS);
  state.chatters = new Map(chatters.map((item) => [item.id, item]));
}

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function emptyDailyRows(days: number) {
  return Array.from({ length: days }, (_item, index) => {
    const date = new Date(Date.now() - (days - 1 - index) * 24 * 60 * 60 * 1000);
    return { _id: dayKey(date), total: 0 };
  });
}

function dailyRowsFromMessages(
  messages: StudioLiveMessage[],
  days: number,
  predicate: (message: StudioLiveMessage) => boolean,
) {
  const rows = emptyDailyRows(days);
  const byDate = new Map(rows.map((row) => [row._id, row]));
  for (const message of messages) {
    if (!predicate(message)) continue;
    const row = byDate.get(dayKey(message.createdAt));
    if (row) row.total += 1;
  }
  return rows;
}

export function recordStudioLiveMessage(input: {
  creatorId: string;
  platform?: string;
  kickChannel?: string;
  viewerName: string;
  message: string;
  command?: string;
  eventType?: string;
  giftCount?: number;
  giftAmount?: number;
  viewerCount?: number;
  createdAt?: Date;
}) {
  const creatorId = cleanText(input.creatorId, 160);
  const viewerName = cleanText(input.viewerName, 120);
  const message = cleanText(input.message, 500);
  if (!creatorId || !viewerName || !message) return null;

  const createdAt = input.createdAt ?? new Date();
  const platform = normalizeStreamPlatform(input.platform);
  const state = stateForCreator(creatorId);
  const liveMessage: StudioLiveMessage = {
    id: randomUUID(),
    creatorId,
    platform,
    kickChannel: cleanText(input.kickChannel, 120) || undefined,
    viewerName,
    message,
    command: cleanText(input.command, 80) || undefined,
    eventType: cleanText(input.eventType, 80).toLowerCase() || undefined,
    giftCount: input.giftCount,
    giftAmount: input.giftAmount,
    viewerCount: input.viewerCount,
    createdAt,
  };

  state.recentMessages = [liveMessage, ...state.recentMessages].slice(
    0,
    MAX_RECENT_MESSAGES,
  );

  const chatterId = viewerName.toLocaleLowerCase("tr-TR");
  const previous = state.chatters.get(chatterId);
  state.chatters.set(chatterId, {
    id: chatterId,
    viewerName,
    messages: (previous?.messages ?? 0) + 1,
    lastMessage: message,
    lastSeenAt: createdAt,
    platform,
  });
  pruneState(state);
  return liveMessage;
}

export function getStudioLiveSnapshot(creatorId: string, days = 7) {
  const state = stateForCreator(creatorId);
  pruneState(state);
  const since = Date.now() - days * 24 * 60 * 60 * 1000;
  const messages = state.recentMessages.filter(
    (item) => item.createdAt.getTime() >= since,
  );
  const recentMessages = messages.map((item) => ({
    id: item.id,
    creatorId: item.creatorId,
    platform: item.platform,
    kickChannel: item.kickChannel,
    viewerName: item.viewerName,
    message: item.message,
    command: item.command,
    eventType: item.eventType,
    giftCount: item.giftCount,
    giftAmount: item.giftAmount,
    viewerCount: item.viewerCount,
    createdAt: item.createdAt,
  }));
  const chatters = [...state.chatters.values()]
    .sort((first, second) => second.lastSeenAt.getTime() - first.lastSeenAt.getTime())
    .map((item) => ({
      id: item.id,
      viewerName: item.viewerName,
      messages: item.messages,
      lastMessage: item.lastMessage,
      lastSeenAt: item.lastSeenAt,
      platform: item.platform,
    }));

  return {
    recentMessages,
    chatters,
    chartEvents: recentMessages,
    chatCount: recentMessages.length,
    commandCount: recentMessages.filter((item) => item.command).length,
    dailyChat: dailyRowsFromMessages(recentMessages, days, () => true),
    dailyCommands: dailyRowsFromMessages(recentMessages, days, (item) =>
      Boolean(item.command),
    ),
  };
}

export function getStudioLiveChatters(
  creatorId: string,
  windowMinutes = 10,
  platformId?: string,
) {
  const state = stateForCreator(creatorId);
  pruneState(state);
  const since = Date.now() - windowMinutes * 60 * 1000;
  const platform = platformId ? normalizeStreamPlatform(platformId) : null;
  return [...state.chatters.values()]
    .filter(
      (item) =>
        item.lastSeenAt.getTime() >= since && (!platform || item.platform === platform),
    )
    .sort((first, second) => second.lastSeenAt.getTime() - first.lastSeenAt.getTime())
    .map((item) => ({
      id: item.id,
      viewerName: item.viewerName,
      source: "recent_chat" as const,
      lastSeenAt: item.lastSeenAt.toISOString(),
    }));
}
