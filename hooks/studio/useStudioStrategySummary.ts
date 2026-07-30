"use client";

import { useMemo } from "react";
import {
  buildStudioStrategyDashboard,
  buildStudioStrategyRawData,
  renderFallbackStrategyMarkdown,
} from "../../lib/studio/studioInsights";
import type { CreatorToolData, LiveLinkItem } from "../../util/studio/dashboardTypes";
import { formatDate } from "../../util/studio/dashboardUtils";
type StudioStrategySummaryModel = Record<string, any> & {
  links: LiveLinkItem[];
  toolData: CreatorToolData | null;
};

export function useStudioStrategySummary(model: StudioStrategySummaryModel) {
  const { toolData, links, channelTitle, platform, platformIntegration, webAi } = model;

  const platformCharts = toolData?.platformCharts;

  const strategyInput = useMemo(() => {
    const platformId = String(platform.id ?? "").toLowerCase();
    const platformGiftLabel =
      platformId === "twitch"
        ? "Bits/gifts"
        : platformId === "kick"
          ? "Kicks/gifts"
          : "Platform gifts";
    const platformRevenueLabel =
      platformId === "twitch"
        ? "Twitch Bits/subscription value"
        : platformId === "kick"
          ? "Kick Kicks/subscription value"
          : "Platform revenue value";
    const linkCounts = links.reduce(
      (acc, item) => {
        if (item.status === "pending") acc.pending += 1;
        if (item.status === "approved") acc.approved += 1;
        if (item.status === "hidden") acc.hidden += 1;
        return acc;
      },
      { pending: 0, approved: 0, hidden: 0 },
    );
    const streamMinutes = platformCharts?.totals.streamMinutes ?? 0;
    const chatMessages = toolData?.streamAnalytics?.chatMessages ?? 0;
    const uniqueChatters = Math.max(
      toolData?.chattersTotal ?? 0,
      toolData?.liveChatters?.total ?? 0,
    );
    return {
      streamerName: channelTitle,
      platformLabel: platform.label,
      category:
        platformCharts?.categories?.[0]?.name ||
        platformIntegration?.live?.categoryName,
      durationHours: streamMinutes / 60,
      averageViewers: platformCharts?.totals.averageViewers ?? 0,
      peakViewers:
        platformCharts?.totals.peakViewers ||
        platformIntegration?.live?.viewerCount ||
        0,
      followersGained: platformCharts?.totals.newFollowers ?? 0,
      subscribersGained: platformCharts?.totals.newSubscribers ?? 0,
      gifts:
        platformCharts?.totals.gifts ||
        toolData?.kickRewardRedemptions?.length ||
        0,
      giftValue: platformCharts?.totals.giftValue ?? 0,
      platformRevenueTotal: platformCharts?.totals.giftValue ?? 0,
      platformRevenueLabel,
      platformGiftLabel,
      streamsCount: platformCharts?.totals.streamsCount ?? 0,
      activeDays: platformCharts?.profileSummary.activeDays ?? 0,
      totalFollowers:
        platformIntegration?.live?.followersTotal ??
        platformCharts?.profileSummary.followers ??
        0,
      totalSubscribers: platformIntegration?.live?.subscribersTotal ?? 0,
      liveViewers: platformIntegration?.live?.viewerCount ?? 0,
      chatMessages,
      commands: toolData?.streamAnalytics?.commands ?? 0,
      capturedLinks: toolData?.streamAnalytics?.capturedLinks ?? links.length,
      pendingLinks: linkCounts.pending,
      approvedLinks: linkCounts.approved,
      hiddenLinks: linkCounts.hidden,
      uniqueChatters,
      messagesPerMinute:
        streamMinutes > 0
          ? chatMessages / Math.max(1, streamMinutes)
          : chatMessages / Math.max(1, 7 * 24 * 60),
      retentionRate:
        (platformCharts?.totals.peakViewers ?? 0) > 0
          ? ((platformCharts?.totals.averageViewers ?? 0) /
              Math.max(1, platformCharts?.totals.peakViewers ?? 0)) *
            100
          : 0,
      conversionRate:
        Math.max(0, toolData?.streamAnalytics?.chatMessages ?? 0) > 0
          ? ((platformCharts?.totals.newFollowers ?? 0) +
              (platformCharts?.totals.newSubscribers ?? 0) +
              (platformCharts?.totals.gifts ||
                toolData?.kickRewardRedemptions?.length ||
                0)) /
            Math.max(1, toolData?.streamAnalytics?.chatMessages ?? 0) *
            100
          : 0,
      recentMessages: toolData?.kickChat ?? [],
      daily: (platformCharts?.daily ?? []).map((item) => ({
        date: item.date,
        chatMessages: item.chatMessages,
        peakViewers: item.peakViewers,
        newFollowers: item.newFollowers,
        newSubscribers: item.newSubscribers,
        streamMinutes: item.streamMinutes,
      })),
    };
  }, [
    channelTitle,
    links,
    platform.label,
    platform.id,
    platformCharts,
    platformIntegration?.live?.categoryName,
    platformIntegration?.live?.followersTotal,
    platformIntegration?.live?.subscribersTotal,
    platformIntegration?.live?.viewerCount,
    toolData,
  ]);

  const strategyRawData = useMemo(
    () => buildStudioStrategyRawData(strategyInput),
    [strategyInput],
  );

  const fallbackStrategyMarkdown = useMemo(
    () => renderFallbackStrategyMarkdown(strategyInput),
    [strategyInput],
  );

  const strategyMarkdown = webAi.markdown || fallbackStrategyMarkdown;
  const strategyDashboard = useMemo(
    () => buildStudioStrategyDashboard(strategyMarkdown, strategyRawData),
    [strategyMarkdown, strategyRawData],
  );
  const strategyUpdatedAt = useMemo(() => {
    const lastChatAt =
      toolData?.chatters?.[0]?.lastSeenAt ||
      toolData?.liveChatters?.chatters?.[0]?.lastSeenAt;
    return formatDate(lastChatAt) || "live stream";
  }, [toolData?.chatters, toolData?.liveChatters]);

  return {
    platformCharts,
    strategyInput,
    strategyRawData,
    fallbackStrategyMarkdown,
    strategyMarkdown,
    strategyDashboard,
    strategyUpdatedAt,
  };
}
