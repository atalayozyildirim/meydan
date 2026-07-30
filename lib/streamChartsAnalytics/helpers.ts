import type { StreamPlatformId } from "../studio/studioPlatform";
import type {
  DailyBroadcastDetail,
  PlatformChartsPayload,
  PlatformDailyPoint,
  PlatformEventKind,
  RawChatEvent,
  StreamSessionMetrics,
} from "./types";

const SESSION_GAP_MS = 90 * 60 * 1000;

const FOLLOW_RE =
  /\b(yeni\s+)?takip(c[iı]|çi)|follow(ed|er)?|just\s+followed|started\s+following|ho[sş]\s*geldin\s+takip/i;
const SUB_RE =
  /\b(abone\s+oldu|subscribed|subscription|gifted\s+a\s+sub|sub\s+gift|yeni\s+abone|resub|re-sub)/i;
const GIFT_RE =
  /\b(gifted|hediye|kicks?\s+gift|sent\s+\d+\s+kicks?|bits?\s+cheer|cheer(ed)?|super\s+chat|süper\s+sohbet)/i;
const RAID_RE = /\b(raid|baskın)\b/i;

export function platformMetricLabels(platformId: StreamPlatformId) {
  switch (platformId) {
    case "twitch":
      return {
        followers: "Daily followers",
        subscribers: "Daily subscribers",
        gifts: "Daily bits / gifts",
        viewers: "Daily peak viewers",
        chat: "Daily chat",
        streams: "Streams started",
      };
    case "youtube":
      return {
        followers: "Daily subscriber growth",
        subscribers: "Memberships",
        gifts: "Daily Super Chat",
        viewers: "Daily peak viewers",
        chat: "Daily chat",
        streams: "Streams started",
      };
    case "kick":
      return {
        followers: "Daily followers",
        subscribers: "Daily subscribers",
        gifts: "Daily Kick gifts",
        viewers: "Daily peak viewers",
        chat: "Daily chat",
        streams: "Streams started",
      };
    default:
      return {
        followers: "Daily followers",
        subscribers: "Daily subscribers",
        gifts: "Daily gifts",
        viewers: "Daily peak viewers",
        chat: "Daily chat",
        streams: "Streams started",
      };
  }
}

export function classifyPlatformEvent(event: RawChatEvent): PlatformEventKind {
  const explicit = cleanKind(event.eventType);
  if (explicit !== "unknown") return explicit;

  const haystack = `${event.message ?? ""} ${event.command ?? ""}`.trim();
  if (!haystack) return "chat";
  if (RAID_RE.test(haystack)) return "raid";
  if (GIFT_RE.test(haystack)) return "gift";
  if (SUB_RE.test(haystack)) return "sub";
  if (FOLLOW_RE.test(haystack)) return "follow";
  if (typeof event.viewerCount === "number" && event.viewerCount > 0) return "viewer";
  if (event.command) return "chat";
  return "chat";
}

export function cleanKind(value?: string): PlatformEventKind {
  const raw = (value ?? "").toLowerCase();
  if (raw === "chat.message.sent") return "chat";
  if (raw === "channel.followed") return "follow";
  if (raw === "channel.subscription.new" || raw === "channel.subscription.renewal")
    return "sub";
  if (raw === "channel.subscription.gifts" || raw === "kicks.gifted") return "gift";
  if (raw === "livestream.status.updated") return "stream_start";
  if (raw === "follow" || raw === "follower") return "follow";
  if (raw === "sub" || raw === "subscriber" || raw === "subscription") return "sub";
  if (raw === "gift" || raw === "donation" || raw === "tip") return "gift";
  if (raw === "raid") return "raid";
  if (raw === "viewer" || raw === "viewers") return "viewer";
  if (raw === "stream_start" || raw === "live_start" || raw === "live")
    return "stream_start";
  if (raw === "stream_end" || raw === "live_end" || raw === "offline")
    return "stream_end";
  if (raw === "chat" || raw === "message") return "chat";
  return "unknown";
}

export function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function dayLabelTr(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function emptyDailyPoint(date: string): PlatformDailyPoint {
  return {
    date,
    streamsCount: 0,
    averageViewers: 0,
    newFollowers: 0,
    newSubscribers: 0,
    gifts: 0,
    giftValue: 0,
    peakViewers: 0,
    chatMessages: 0,
    uniqueChatters: 0,
    raids: 0,
    streamMinutes: 0,
  };
}

export function emptySession(start: Date): {
  startedAt: Date;
  endedAt: Date;
  newFollowers: number;
  newSubscribers: number;
  gifts: number;
  giftValue: number;
  peakViewers: number;
  viewerSamples: number[];
  chatMessages: number;
  raids: number;
  chatters: Set<string>;
  title?: string;
  categoryName?: string;
  categoryImageUrl?: string;
} {
  return {
    startedAt: start,
    endedAt: start,
    newFollowers: 0,
    newSubscribers: 0,
    gifts: 0,
    giftValue: 0,
    peakViewers: 0,
    viewerSamples: [],
    chatMessages: 0,
    raids: 0,
    chatters: new Set(),
  };
}

export function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function eventCategory(event: RawChatEvent) {
  return (
    cleanText(event.categoryName) ||
    cleanText(event.gameName) ||
    cleanText(event.category) ||
    ""
  );
}

export function eventCategoryImage(event: RawChatEvent) {
  return (
    cleanText(event.categoryImageUrl, 500) ||
    cleanText(event.gameImageUrl, 500) ||
    cleanText(event.imageUrl, 500) ||
    ""
  );
}

export function parseGiftNumbers(message?: string) {
  const text = message ?? "";
  const countMatch = text.match(/(\d+)\s*(kicks?|bits?|hediye)/i);
  const amountMatch = text.match(/(\d+)\s*(₺|tl|usd|\$)/i);
  return {
    giftCount: countMatch ? Number(countMatch[1]) : 1,
    giftValue: amountMatch ? Number(amountMatch[1]) : 0,
  };
}

export function applyEvent(
  session: ReturnType<typeof emptySession>,
  event: RawChatEvent,
  at: Date,
) {
  session.endedAt = at;
  session.title = session.title || cleanText(event.title, 180) || undefined;
  session.categoryName = session.categoryName || eventCategory(event) || undefined;
  session.categoryImageUrl =
    session.categoryImageUrl || eventCategoryImage(event) || undefined;
  const kind = classifyPlatformEvent(event);
  const giftNumbers =
    kind === "gift"
      ? {
          giftCount: Math.max(
            1,
            Number(event.giftCount ?? parseGiftNumbers(event.message).giftCount),
          ),
          giftValue: Math.max(
            0,
            Number(event.giftAmount ?? parseGiftNumbers(event.message).giftValue),
          ),
        }
      : { giftCount: 0, giftValue: 0 };

  if (event.viewerName && (kind === "chat" || kind === "unknown")) {
    session.chatters.add(event.viewerName);
  }

  switch (kind) {
    case "follow":
      session.newFollowers += 1;
      break;
    case "sub":
      session.newSubscribers += 1;
      break;
    case "gift":
      session.gifts += giftNumbers.giftCount;
      session.giftValue += giftNumbers.giftValue;
      break;
    case "raid":
      session.raids += 1;
      break;
    case "viewer": {
      const viewers = Math.max(0, Number(event.viewerCount ?? 0));
      session.peakViewers = Math.max(session.peakViewers, viewers);
      if (viewers > 0) session.viewerSamples.push(viewers);
      break;
    }
    case "chat":
    default:
      session.chatMessages += 1;
      if (event.viewerName) session.chatters.add(event.viewerName);
      break;
  }
}

export function finalizeSession(
  session: ReturnType<typeof emptySession>,
  index: number,
): StreamSessionMetrics {
  const durationMinutes = Math.max(
    1,
    Math.round((session.endedAt.getTime() - session.startedAt.getTime()) / 60000),
  );
  return {
    id: `session-${session.startedAt.getTime()}-${index}`,
    date: dayKey(session.startedAt),
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt.toISOString(),
    title: session.title,
    categoryName: session.categoryName,
    categoryImageUrl: session.categoryImageUrl,
    durationMinutes,
    averageViewers: session.viewerSamples.length
      ? Math.round(
          session.viewerSamples.reduce((total, value) => total + value, 0) /
            session.viewerSamples.length,
        )
      : 0,
    newFollowers: session.newFollowers,
    newSubscribers: session.newSubscribers,
    gifts: session.gifts,
    giftValue: session.giftValue,
    peakViewers: session.peakViewers,
    chatMessages: session.chatMessages,
    uniqueChatters: session.chatters.size,
    raids: session.raids,
  };
}

export function buildStreamSessions(events: RawChatEvent[]): StreamSessionMetrics[] {
  const sorted = [...events]
    .map((event) => ({
      event,
      at:
        event.createdAt instanceof Date
          ? event.createdAt
          : new Date(event.createdAt ?? Date.now()),
    }))
    .filter((item) => !Number.isNaN(item.at.getTime()))
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  const sessions: StreamSessionMetrics[] = [];
  let current: ReturnType<typeof emptySession> | null = null;

  const closeCurrent = () => {
    if (!current) return;
    sessions.push(finalizeSession(current, sessions.length));
    current = null;
  };

  for (const { event, at } of sorted) {
    const kind = classifyPlatformEvent(event);

    if (kind === "stream_start") {
      closeCurrent();
      current = emptySession(at);
      current.title = cleanText(event.title, 180) || undefined;
      current.categoryName = eventCategory(event) || undefined;
      current.categoryImageUrl = eventCategoryImage(event) || undefined;
      continue;
    }

    if (kind === "stream_end") {
      if (current) {
        applyEvent(current, event, at);
        closeCurrent();
      }
      continue;
    }

    if (!current) {
      if (kind === "viewer") {
        current = emptySession(at);
        applyEvent(current, event, at);
      }
      continue;
    }

    if (at.getTime() - current.endedAt.getTime() > SESSION_GAP_MS) {
      closeCurrent();
      continue;
    }

    applyEvent(current, event, at);
  }

  closeCurrent();
  return sessions;
}

export function rollupDailyFromSessions(
  days: number,
  sessions: StreamSessionMetrics[],
): { daily: PlatformDailyPoint[]; dailyDetail: DailyBroadcastDetail[] } {
  const daily = Array.from({ length: days }, (_item, index) => {
    const date = new Date(Date.now() - (days - 1 - index) * 24 * 60 * 60 * 1000);
    return emptyDailyPoint(dayKey(date));
  });

  const sessionsByDate = new Map<string, StreamSessionMetrics[]>();
  for (const session of sessions) {
    const bucket = sessionsByDate.get(session.date) ?? [];
    bucket.push(session);
    sessionsByDate.set(session.date, bucket);
  }

  const dailyDetail: DailyBroadcastDetail[] = daily.map((row) => {
    const daySessions = sessionsByDate.get(row.date) ?? [];
    for (const session of daySessions) {
      row.streamsCount += 1;
      if (session.averageViewers > 0) {
        row.averageViewers = Math.round(
          (row.averageViewers * Math.max(0, row.streamsCount - 1) +
            session.averageViewers) /
            row.streamsCount,
        );
      }
      row.newFollowers += session.newFollowers;
      row.newSubscribers += session.newSubscribers;
      row.gifts += session.gifts;
      row.giftValue += session.giftValue;
      row.peakViewers = Math.max(row.peakViewers, session.peakViewers);
      row.chatMessages += session.chatMessages;
      row.raids += session.raids;
      row.streamMinutes += session.durationMinutes;
    }

    row.uniqueChatters = daySessions.reduce(
      (max, item) => Math.max(max, item.uniqueChatters),
      0,
    );

    return {
      date: row.date,
      dayLabel: dayLabelTr(row.date),
      streamsCount: row.streamsCount,
      averageViewers: row.averageViewers,
      newFollowers: row.newFollowers,
      newSubscribers: row.newSubscribers,
      gifts: row.gifts,
      giftValue: row.giftValue,
      peakViewers: row.peakViewers,
      chatMessages: row.chatMessages,
      uniqueChatters: row.uniqueChatters,
      raids: row.raids,
      streamMinutes: row.streamMinutes,
      sessions: daySessions.sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
      ),
    };
  });

  return { daily, dailyDetail };
}

export function buildCategorySummary(
  sessions: StreamSessionMetrics[],
  fallback?: { name?: string; imageUrl?: string },
): PlatformChartsPayload["categories"] {
  if (sessions.length === 0 && fallback?.name) {
    return [
      {
        id: fallback.name.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/gi, "-"),
        name: fallback.name,
        imageUrl: fallback.imageUrl,
        streamCount: 0,
        airtimeMinutes: 0,
        averageViewers: 0,
        peakViewers: 0,
        chatMessages: 0,
        uniqueChatters: 0,
        lastStreamAt: undefined,
        topStreamTitle: undefined,
        share: 0,
      },
    ];
  }
  const buckets = new Map<string, PlatformChartsPayload["categories"][number]>();
  for (const session of sessions) {
    const name = session.categoryName || fallback?.name || "General stream";
    const id = name.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/gi, "-");
    const current = buckets.get(id) ?? {
      id,
      name,
      imageUrl: session.categoryImageUrl || fallback?.imageUrl,
      streamCount: 0,
      airtimeMinutes: 0,
      averageViewers: 0,
      peakViewers: 0,
      chatMessages: 0,
      uniqueChatters: 0,
      lastStreamAt: undefined,
      topStreamTitle: undefined,
      share: 0,
    };
    current.streamCount += 1;
    current.airtimeMinutes += session.durationMinutes;
    current.peakViewers = Math.max(current.peakViewers, session.peakViewers);
    current.chatMessages += session.chatMessages;
    current.uniqueChatters = Math.max(current.uniqueChatters, session.uniqueChatters);
    if (
      !current.lastStreamAt ||
      new Date(session.startedAt).getTime() > new Date(current.lastStreamAt).getTime()
    ) {
      current.lastStreamAt = session.startedAt;
    }
    if (
      session.title &&
      (!current.topStreamTitle || session.peakViewers >= current.peakViewers)
    ) {
      current.topStreamTitle = session.title;
    }
    if (session.averageViewers > 0) {
      current.averageViewers = Math.round(
        (current.averageViewers * Math.max(0, current.streamCount - 1) +
          session.averageViewers) /
          current.streamCount,
      );
    }
    current.imageUrl =
      current.imageUrl || session.categoryImageUrl || fallback?.imageUrl;
    buckets.set(id, current);
  }

  const totalMinutes = [...buckets.values()].reduce(
    (total, item) => total + item.airtimeMinutes,
    0,
  );
  return [...buckets.values()]
    .map((item) => ({
      ...item,
      share:
        totalMinutes > 0 ? Math.round((item.airtimeMinutes / totalMinutes) * 100) : 0,
    }))
    .sort((first, second) => second.airtimeMinutes - first.airtimeMinutes)
    .slice(0, 8);
}
