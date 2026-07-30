import type { KickLiveSnapshot } from "../../../lib/platformApis/kick";
import type { StreamEventType } from "../../models/StreamEvent";
import type { KickIngestEventInput } from "./kick.types";

export function normalizeKickSnapshot(input: {
  creatorId: string;
  live: KickLiveSnapshot | null;
}) {
  const live = input.live;
  const now = new Date();
  return {
    creatorId: input.creatorId,
    platform: "kick" as const,
    isLive: Boolean(live?.isLive),
    viewerCount: safeNumber(live?.viewerCount),
    followersCount: safeNumber(live?.followersTotal),
    subscriberCount: safeNumber(live?.subscribersTotal),
    title: cleanText(live?.title, 180) || undefined,
    category: cleanText(live?.categoryName, 120) || undefined,
    collectedAt: now,
    createdAt: now,
  };
}

export function normalizeKickIngestEvent(input: KickIngestEventInput) {
  return {
    creatorId: input.creatorId,
    platform: "kick" as const,
    type: mapKickEventType(input.eventType),
    username: cleanText(input.viewerName, 120) || undefined,
    message: cleanText(input.message, 500) || undefined,
    amount: safeOptionalNumber(input.giftAmount),
    giftCount: safeOptionalNumber(input.giftCount),
    metadata: {
      externalEventId: cleanText(input.externalId, 160) || undefined,
      rawEventType: cleanText(input.eventType, 80) || undefined,
      viewerCount: safeOptionalNumber(input.viewerCount),
    },
    createdAt: input.createdAt,
  };
}

function mapKickEventType(value: unknown): StreamEventType {
  const event = cleanText(value, 80).toLowerCase();
  if (/gift|subscription\.gifts/.test(event)) return "gift_sub";
  if (/sub|subscription/.test(event)) return "new_subscriber";
  if (/follow/.test(event)) return "follow";
  if (/kick/.test(event)) return "kick";
  if (/support|fire/.test(event)) return "support";
  return "chat_message";
}

function safeNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : 0;
}

function safeOptionalNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : undefined;
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}
