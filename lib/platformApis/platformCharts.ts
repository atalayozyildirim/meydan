import type { StreamPlatformConfig } from "../studio/studioPlatform";
import {
  buildCategorySummary,
  buildStreamSessions,
  classifyPlatformEvent,
  platformMetricLabels,
  rollupDailyFromSessions,
} from "../streamChartsAnalytics/helpers";
import type {
  PlatformChartsPayload,
  PlatformChartsTotals,
  RawChatEvent,
} from "../streamChartsAnalytics/types";

export function buildPlatformCharts(input: {
  platform: StreamPlatformConfig;
  events: RawChatEvent[];
  windowDays?: number;
  live?: {
    isLive?: boolean;
    viewerCount?: number;
    title?: string;
    categoryName?: string;
    categoryId?: string;
    categoryImageUrl?: string;
    categoryTags?: string[];
    followersTotal?: number;
    subscribersTotal?: number;
    canceledSubscribersTotal?: number;
    recentBroadcasts?: Array<{
      id: string;
      title?: string;
      startedAt?: string;
      durationMs?: number;
      viewerCount?: number;
      views?: number;
      categoryName?: string;
      categoryId?: string;
      categoryImageUrl?: string;
      categoryTags?: string[];
      thumbnailUrl?: string;
    }>;
  };
}): PlatformChartsPayload {
  const days = input.windowDays ?? 7;
  const since = Date.now() - days * 24 * 60 * 60 * 1000;
  const sourceEvents = input.events.filter((event) => {
    const createdAt =
      event.createdAt instanceof Date
        ? event.createdAt
        : new Date(event.createdAt ?? Date.now());
    return createdAt.getTime() >= since && !Number.isNaN(createdAt.getTime());
  });
  const inWindow =
    input.live?.isLive && input.live.viewerCount !== undefined
      ? [
          ...sourceEvents,
          {
            _id: { toString: () => `live-now-${Date.now()}` },
            platform: input.platform.id,
            eventType: "viewer",
            viewerName: "Platform API",
            message: input.live.title || input.live.categoryName || "Live snapshot",
            viewerCount: input.live.viewerCount,
            followersTotal: input.live.followersTotal,
            subscribersTotal: input.live.subscribersTotal,
            canceledSubscribersTotal: input.live.canceledSubscribersTotal,
            title: input.live.title,
            categoryName: input.live.categoryName,
            categoryId: input.live.categoryId,
            categoryImageUrl: input.live.categoryImageUrl,
            categoryTags: input.live.categoryTags,
            createdAt: new Date(),
          },
        ]
      : sourceEvents;
  const broadcastEvents = (input.live?.recentBroadcasts ?? []).flatMap((broadcast) => {
    const startedAt = broadcast.startedAt ? new Date(broadcast.startedAt) : null;
    if (!startedAt || Number.isNaN(startedAt.getTime())) return [];
    if (startedAt.getTime() < since) return [];
    const durationMs = Math.max(60_000, Math.round(broadcast.durationMs ?? 60_000));
    const endedAt = new Date(startedAt.getTime() + durationMs);
    const sampleAt = new Date(startedAt.getTime() + Math.min(durationMs, 5 * 60_000));
    const viewerCount = Math.max(
      0,
      Math.round(Number(broadcast.viewerCount ?? broadcast.views ?? 0)),
    );
    const base = {
      platform: input.platform.id,
      viewerName: "Kick API",
      message: broadcast.title || broadcast.categoryName || "Kick broadcast",
      title: broadcast.title,
      categoryName: broadcast.categoryName,
      categoryId: broadcast.categoryId,
      categoryImageUrl: broadcast.categoryImageUrl || broadcast.thumbnailUrl,
      categoryTags: broadcast.categoryTags,
    };
    return [
      {
        ...base,
        _id: { toString: () => `kick-broadcast-start-${broadcast.id}` },
        eventType: "stream_start",
        createdAt: startedAt,
      },
      {
        ...base,
        _id: { toString: () => `kick-broadcast-viewer-${broadcast.id}` },
        eventType: "viewer",
        viewerCount,
        createdAt: sampleAt,
      },
      {
        ...base,
        _id: { toString: () => `kick-broadcast-end-${broadcast.id}` },
        eventType: "stream_end",
        viewerCount,
        createdAt: endedAt,
      },
    ];
  });

  const sessions = buildStreamSessions([...broadcastEvents, ...inWindow]);
  if (sessions.length > 0 && input.live?.categoryName) {
    const latest = sessions.at(-1);
    if (latest && !latest.categoryName) {
      latest.categoryName = input.live.categoryName;
      latest.categoryImageUrl = input.live.categoryImageUrl;
      latest.title = latest.title || input.live.title;
    }
  }
  const { daily, dailyDetail } = rollupDailyFromSessions(days, sessions);

  const totals: PlatformChartsTotals = {
    streamsCount: sessions.length,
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

  for (const row of daily) {
    if (row.averageViewers > 0) {
      const daysWithAverage =
        daily.filter((item) => item.averageViewers > 0).length || 1;
      totals.averageViewers += row.averageViewers / daysWithAverage;
    }
    totals.newFollowers += row.newFollowers;
    totals.newSubscribers += row.newSubscribers;
    totals.gifts += row.gifts;
    totals.giftValue += row.giftValue;
    totals.peakViewers = Math.max(totals.peakViewers, row.peakViewers);
    totals.chatMessages += row.chatMessages;
    totals.uniqueChatters += row.uniqueChatters;
    totals.raids += row.raids;
    totals.streamMinutes += row.streamMinutes;
  }
  totals.averageViewers = Math.round(totals.averageViewers);
  if (input.live?.viewerCount && input.live.viewerCount > totals.peakViewers) {
    totals.peakViewers = Math.round(input.live.viewerCount);
  }
  if (input.live?.viewerCount && totals.averageViewers === 0) {
    totals.averageViewers = Math.round(input.live.viewerCount);
  }
  const activeDates = new Set(sessions.map((session) => session.date));
  const peakDay = dailyDetail
    .filter((day) => day.peakViewers > 0)
    .sort((first, second) => second.peakViewers - first.peakViewers)[0];
  const profileSummary = {
    followers: Math.max(
      0,
      Math.round(Number(input.live?.followersTotal ?? 0)),
      ...inWindow
        .map((event) => Math.round(Number(event.followersTotal ?? 0)))
        .filter((value) => value > 0),
      totals.newFollowers,
    ),
    peakViewers: totals.peakViewers,
    peakViewersDate: peakDay?.date,
    averageViewers: totals.averageViewers,
    airtimeMinutes: totals.streamMinutes,
    airtimeMinutesPerDay:
      activeDates.size > 0 ? Math.round(totals.streamMinutes / activeDates.size) : 0,
    activeDays: activeDates.size,
  };
  const categories = buildCategorySummary(sessions, {
    name: input.live?.categoryName,
    imageUrl: input.live?.categoryImageUrl,
  });

  const recentEvents: PlatformChartsPayload["recentEvents"] = [];
  for (const { event } of [...inWindow]
    .map((event) => ({
      event,
      at:
        event.createdAt instanceof Date
          ? event.createdAt
          : new Date(event.createdAt ?? Date.now()),
    }))
    .sort((a, b) => b.at.getTime() - a.at.getTime())) {
    const kind = classifyPlatformEvent(event);
    if (kind === "chat" || kind === "unknown") continue;
    if (recentEvents.length >= 16) break;
    const createdAt =
      event.createdAt instanceof Date
        ? event.createdAt
        : new Date(event.createdAt ?? Date.now());
    recentEvents.push({
      id: event._id?.toString() ?? `${kind}-${createdAt.getTime()}`,
      kind,
      viewerName: event.viewerName,
      message: event.message,
      viewerCount: event.viewerCount,
      createdAt: createdAt.toISOString(),
    });
  }

  return {
    windowDays: days,
    profileSummary,
    categories,
    totals,
    daily,
    dailyDetail,
    recentEvents,
    metricLabels: platformMetricLabels(input.platform.id),
  };
}
