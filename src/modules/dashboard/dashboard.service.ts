import { repairProfileCreatorLinks } from "../../../lib/creator/creatorLinksRepair";
import { getMongoDb } from "../../../lib/db/mongodb";
import type { PlatformIntegrationStatus } from "../../../lib/platformApis";
import { filterEventsForPlatform } from "../../../lib/server/streamEvents";
import { buildPlatformCharts } from "../../../lib/platformApis/streamChartsAnalytics";
import type { RawChatEvent } from "../../../lib/streamChartsAnalytics/types";
import { getStudioLiveSnapshot } from "../../../lib/studio/studioLiveState";
import { resolveStreamPlatform } from "../../../lib/studio/studioPlatform";
import { DASHBOARD_WINDOW_DAYS } from "./dashboard.constants";
import {
  dailyCountsFromItems,
  emptyDailyMetrics,
  hasUrl,
} from "./dashboard.mapper";
import { buildDashboardPayload } from "./dashboard.payload";
import { loadDashboardPlatformData, startPlatformRuntime } from "./dashboard.platform";
import { loadCreatorDashboardRows } from "./dashboard.repository";
import type {
  DashboardCreatorLinks,
  DashboardDailyMetric,
  DashboardEvent,
  DashboardRequest,
} from "./dashboard.types";

export async function getDashboardData(request: DashboardRequest) {
  const db = await getMongoDb();
  const uid = request.uid;
  const since = new Date(Date.now() - DASHBOARD_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const liveSnapshot = getStudioLiveSnapshot(uid, DASHBOARD_WINDOW_DAYS);
  const rows = await loadCreatorDashboardRows({ db, uid, since });
  const [profile] = rows;
  const creatorLinks = await resolveCreatorLinks(uid, profile?.creatorLinks);
  const platform = resolveDashboardPlatform(creatorLinks, request.requestedPlatform);

  startPlatformRuntime(uid, platform);
  const platformData = await loadDashboardPlatformData({ db, uid, platform, since });
  const runtime = filterDashboardRuntime(
    liveSnapshot,
    platformData.snapshotEvents,
    platform.id,
  );
  const dailyMetrics = buildDailyMetrics(runtime.messages, rows[6], rows[7]);
  const charts = buildDashboardCharts({
    platform,
    integration: platformData.integration,
    events: runtime.events,
    dailyMetrics,
    chatterCount: runtime.chatters.length,
    liveChatterCount: platformData.liveChatters.total,
  });

  return buildDashboardPayload({
    rows,
    creatorLinks,
    platformData,
    charts,
    messages: runtime.messages,
    chatters: runtime.chatters,
    platform,
    dailyMetrics,
  });
}

export async function submitCreatorApplication(input: {
  uid: string;
  displayName: string;
  creatorLinks: Record<string, unknown>;
}) {
  const db = await getMongoDb();
  const now = new Date();
  await db.collection("creator_applications").updateOne(
    { uid: input.uid, status: "pending" },
    {
      $set: { ...input, status: "pending", updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );
}

function filterDashboardRuntime(
  liveSnapshot: ReturnType<typeof getStudioLiveSnapshot>,
  snapshotEvents: DashboardEvent[],
  platformId: ReturnType<typeof resolveStreamPlatform>["id"],
) {
  const events = filterEventsForPlatform(
    [
      ...(liveSnapshot.chartEvents as DashboardEvent[]),
      ...(snapshotEvents as DashboardEvent[]),
    ],
    platformId,
  ) as DashboardEvent[];
  const messages = filterEventsForPlatform(
    liveSnapshot.recentMessages as DashboardEvent[],
    platformId,
  ) as DashboardEvent[];
  const chatters = (liveSnapshot.chatters as DashboardEvent[]).filter(
    (item) => item.platform === platformId,
  );
  return { events, messages, chatters };
}

function buildDashboardCharts(input: {
  platform: ReturnType<typeof resolveStreamPlatform>;
  integration: PlatformIntegrationStatus;
  events: DashboardEvent[];
  dailyMetrics: DashboardDailyMetric[];
  chatterCount: number;
  liveChatterCount: number;
}) {
  const charts = buildPlatformCharts({
    platform: input.platform,
    events: toRawChatEvents(input.events),
    windowDays: DASHBOARD_WINDOW_DAYS,
    live: input.integration.live
      ? pickChartLiveFields(input.integration.live)
      : undefined,
  });
  mergeChatMetrics(
    charts,
    input.dailyMetrics,
    input.chatterCount,
    input.liveChatterCount,
  );
  return charts;
}

async function resolveCreatorLinks(uid: string, links: unknown) {
  return repairProfileCreatorLinks(
    uid,
    links as DashboardCreatorLinks | undefined,
  );
}

function resolveDashboardPlatform(links: DashboardCreatorLinks, requested: string) {
  return resolveStreamPlatform({
    ...links,
    primaryPlatform:
      requested === "kick" || requested === "twitch" ? requested : links.primaryPlatform,
  });
}

function buildDailyMetrics(
  messages: DashboardEvent[],
  dailySupport: Array<{ _id: string; total: number }>,
  dailyFire: Array<{ _id: string; total: number }>,
) {
  const dailyMetrics = emptyDailyMetrics(DASHBOARD_WINDOW_DAYS);
  const byDate = new Map(dailyMetrics.map((item) => [item.date, item]));
  assignDailyTotals(byDate, "chatMessages", dailyCountsFromItems(messages, 7));
  assignDailyTotals(
    byDate,
    "commands",
    dailyCountsFromItems(messages, 7, (item) => Boolean(item.command)),
  );
  assignDailyTotals(
    byDate,
    "capturedLinks",
    dailyCountsFromItems(messages, 7, (item) => hasUrl(item.message)),
  );
  assignDailyTotals(byDate, "supportAmount", dailySupport);
  assignDailyTotals(byDate, "fireAmount", dailyFire);
  return dailyMetrics;
}

function assignDailyTotals(
  byDate: Map<string, DashboardDailyMetric>,
  key: keyof Omit<DashboardDailyMetric, "date">,
  rows: Array<{ _id: string; total: number }>,
) {
  rows.forEach((row) => {
    const target = byDate.get(row._id);
    if (target) target[key] = row.total ?? 0;
  });
}

function mergeChatMetrics(
  charts: ReturnType<typeof buildPlatformCharts>,
  metrics: DashboardDailyMetric[],
  chatterCount: number,
  liveChatterCount: number,
) {
  const chatByDate = new Map(metrics.map((item) => [item.date, item.chatMessages]));
  charts.daily.forEach((day) => {
    day.chatMessages = Math.max(Number(day.chatMessages ?? 0), chatByDate.get(day.date) ?? 0);
  });
  charts.dailyDetail.forEach((day) => {
    day.chatMessages = Math.max(Number(day.chatMessages ?? 0), chatByDate.get(day.date) ?? 0);
  });
  charts.totals.chatMessages = Math.max(
    charts.totals.chatMessages,
    metrics.reduce((total, day) => total + day.chatMessages, 0),
  );
  charts.totals.uniqueChatters = Math.max(
    charts.totals.uniqueChatters,
    chatterCount,
    liveChatterCount,
  );
}

function toRawChatEvents(events: DashboardEvent[]): RawChatEvent[] {
  return events as RawChatEvent[];
}

function pickChartLiveFields(live: NonNullable<PlatformIntegrationStatus["live"]>) {
  return {
    isLive: live.isLive,
    viewerCount: live.viewerCount,
    title: live.title,
    categoryName: live.categoryName,
    categoryId: live.categoryId,
    categoryImageUrl: live.categoryImageUrl,
    categoryTags: live.categoryTags,
    followersTotal: live.followersTotal,
    subscribersTotal: live.subscribersTotal,
    canceledSubscribersTotal: live.canceledSubscribersTotal,
    recentBroadcasts: live.recentBroadcasts,
  };
}
