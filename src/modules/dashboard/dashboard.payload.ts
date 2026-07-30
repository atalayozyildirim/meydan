import type { PlatformIntegrationStatus } from "../../../lib/platformApis";
import {
  buildMeydanFireAnalytics,
  buildPlatformCharts,
} from "../../../lib/platformApis/streamChartsAnalytics";
import { resolveStreamPlatform } from "../../../lib/studio/studioPlatform";
import { toPublicPlatformIntegration } from "../../../lib/studio/studioPublicStatus";
import {
  CREATOR_CHATTER_RESPONSE_LIMIT,
  CREATOR_RECENT_MESSAGE_LIMIT,
  DASHBOARD_WINDOW_DAYS,
} from "./dashboard.constants";
import { hasUrl, serializeDoc } from "./dashboard.mapper";
import { loadDashboardPlatformData } from "./dashboard.platform";
import { loadCreatorDashboardRows } from "./dashboard.repository";
import type {
  DashboardCreatorLinks,
  DashboardDailyMetric,
  DashboardEvent,
} from "./dashboard.types";

type DashboardRows = Awaited<ReturnType<typeof loadCreatorDashboardRows>>;

export function buildDashboardPayload(input: {
  rows: DashboardRows;
  creatorLinks: DashboardCreatorLinks;
  platformData: Awaited<ReturnType<typeof loadDashboardPlatformData>>;
  charts: ReturnType<typeof buildPlatformCharts>;
  messages: DashboardEvent[];
  chatters: DashboardEvent[];
  platform: ReturnType<typeof resolveStreamPlatform>;
  dailyMetrics: DashboardDailyMetric[];
}) {
  const [profile, receivedFire, withdrawnFire, supportReceived] = input.rows;
  return {
    profile: profile ? serializeDoc({ ...profile, creatorLinks: input.creatorLinks }) : null,
    summary: buildSummary(profile, receivedFire, supportReceived, withdrawnFire),
    topSupporters: input.rows[4].map(serializeDoc),
    topPosts: input.rows[5].map(serializeTopPost),
    streamAnalytics: buildStreamAnalytics(input),
    platformIntegration: toPublicPlatformIntegration(input.platformData.integration),
    platformCharts: input.charts,
    topClips: topClips(input.platformData.integration.live?.recentBroadcasts ?? []),
    kickRewards: input.platformData.integration.live?.rewards ?? [],
    kickRewardRedemptions: input.platformData.integration.live?.rewardRedemptions ?? [],
    meydanFire: buildMeydanFireAnalytics({
      windowDays: DASHBOARD_WINDOW_DAYS,
      receivedFire,
      supportReceived,
      dailyFire: input.rows[7],
      dailySupport: input.rows[6],
    }),
    kickChat: input.messages.slice(0, CREATOR_RECENT_MESSAGE_LIMIT).map(serializeDoc),
    kickChatTotal: input.messages.length,
    chatters: input.chatters.slice(0, CREATOR_CHATTER_RESPONSE_LIMIT).map(serializeDoc),
    chattersTotal: input.chatters.length,
    liveChatters: input.platformData.liveChatters,
  };
}

function buildSummary(
  profile: Record<string, unknown> | null,
  receivedFire: number,
  supportReceived: number,
  withdrawnFire: number,
) {
  return {
    fireBalance: Math.max(0, Math.floor(Number(profile?.fireBalance ?? 0))),
    supportBalance: Math.max(0, Math.floor(Number(profile?.supportBalance ?? 0))),
    receivedFire,
    supportReceived,
    withdrawnFire,
    grossTotal: receivedFire + supportReceived,
  };
}

function serializeTopPost(post: Record<string, unknown>) {
  return {
    ...serializeDoc(post),
    likes: Array.isArray(post.likes) ? post.likes.length : 0,
  };
}

function buildStreamAnalytics(input: {
  platform: ReturnType<typeof resolveStreamPlatform>;
  platformData: { integration: PlatformIntegrationStatus };
  charts: ReturnType<typeof buildPlatformCharts>;
  messages: DashboardEvent[];
  dailyMetrics: DashboardDailyMetric[];
}) {
  const commandCount = input.messages.filter((item) => item.command).length;
  const linkCount = input.messages.filter((item) => hasUrl(item.message)).length;
  const totals = input.charts.totals;
  return {
    windowDays: DASHBOARD_WINDOW_DAYS,
    chatMessages: input.messages.length,
    commands: commandCount,
    capturedLinks: linkCount,
    engagementScore: Math.min(
      100,
      Math.round(
        totals.newFollowers * 4 +
          totals.newSubscribers * 6 +
          totals.gifts * 2 +
          input.messages.length * 0.5 +
          commandCount * 1.5,
      ),
    ),
    dailyMetrics: input.dailyMetrics,
    platform: buildPlatformInfo(input.platform, input.platformData.integration),
  };
}

function buildPlatformInfo(
  platform: ReturnType<typeof resolveStreamPlatform>,
  integration: PlatformIntegrationStatus,
) {
  return {
    id: platform.id,
    label: platform.label,
    handle: platform.handle,
    accent: platform.accent,
    chatLabel: platform.chatLabel,
    viewerLabel: platform.viewerLabel,
    dataSource: platform.dataSource,
    apiReady: integration.ingestReady || integration.apiReady,
  };
}

function topClips(broadcasts: NonNullable<PlatformIntegrationStatus["live"]>["recentBroadcasts"]) {
  return (broadcasts ?? [])
    .slice()
    .sort((first, second) => clipScore(second) - clipScore(first))
    .slice(0, 6);
}

function clipScore(clip: { views?: number; viewerCount?: number }) {
  return Math.max(Number(clip.views ?? 0), Number(clip.viewerCount ?? 0));
}
