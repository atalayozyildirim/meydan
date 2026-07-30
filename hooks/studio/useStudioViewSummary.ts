"use client";

import {
  Gift,
  Image as ImageIcon,
  RadioTower,
  Ticket,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo } from "react";
import type {
  CreatorToolData,
  LiveLinkItem,
  StudioQuizSnapshot,
} from "../../util/studio/dashboardTypes";
import {
  compactList,
  formatCount,
  STUDIO_CHANNEL_DETAIL_RENDER_LIMIT,
  STUDIO_CHAT_MESSAGE_RENDER_LIMIT,
  STUDIO_CHATTER_RENDER_LIMIT,
  STUDIO_EMOTE_RENDER_LIMIT,
  STUDIO_FOLLOWER_RENDER_LIMIT,
  STUDIO_LINK_RENDER_LIMIT,
} from "../../util/studio/dashboardUtils";
type StudioTopClip = NonNullable<CreatorToolData["topClips"]>[number];
type StudioViewSummaryModel = Record<string, any> & {
  links: LiveLinkItem[];
  quiz: StudioQuizSnapshot | null;
  toolData: CreatorToolData | null;
};

export function useStudioViewSummary(model: StudioViewSummaryModel) {
  const { links, toolData, platformIntegration, platform, streamHandle, quiz } = model;

  const counts = useMemo(
    () =>
      links.reduce(
        (acc, item) => {
          if (item.status === "pending") acc.pending += 1;
          if (item.status === "approved") acc.approved += 1;
          if (item.status === "hidden") acc.hidden += 1;
          return acc;
        },
        { pending: 0, approved: 0, hidden: 0 },
      ),
    [links],
  );
  const visibleLinks = useMemo(
    () => compactList(links, STUDIO_LINK_RENDER_LIMIT),
    [links],
  );
  const visibleLiveChatters = useMemo(
    () =>
      compactList(
        toolData?.liveChatters?.chatters,
        STUDIO_CHATTER_RENDER_LIMIT,
        toolData?.liveChatters?.total,
      ),
    [toolData?.liveChatters?.chatters, toolData?.liveChatters?.total],
  );
  const visibleRecentChatters = useMemo(
    () =>
      compactList(
        toolData?.chatters,
        STUDIO_CHATTER_RENDER_LIMIT,
        toolData?.chattersTotal,
      ),
    [toolData?.chatters, toolData?.chattersTotal],
  );
  const visibleKickChat = useMemo(
    () =>
      compactList(
        toolData?.kickChat,
        STUDIO_CHAT_MESSAGE_RENDER_LIMIT,
        toolData?.kickChatTotal,
      ),
    [toolData?.kickChat, toolData?.kickChatTotal],
  );
  const liveAudienceTotal = Math.max(
    visibleLiveChatters.total,
    Math.floor(Number(platformIntegration?.live?.viewerCount ?? 0)),
  );
  const channelAvatar =
    platformIntegration?.live?.profileImageUrl ||
    platformIntegration?.live?.bannerImageUrl;
  const cleanStreamHandle = streamHandle?.replace(/^@+/, "") ?? "";
  const channelDisplayName =
    platformIntegration?.live?.displayName ||
    (cleanStreamHandle ? `@${cleanStreamHandle}` : platform.label);
  const channelHandleLabel = cleanStreamHandle ? `@${cleanStreamHandle}` : "";
  const shouldShowChannelHandle =
    channelHandleLabel &&
    channelDisplayName.replace(/^@+/, "").toLowerCase() !==
      cleanStreamHandle.toLowerCase();
  const chartFollowers = toolData?.platformCharts?.profileSummary.followers;
  const chartSubscribers = toolData?.platformCharts?.totals.newSubscribers;
  const channelFollowers =
    platformIntegration?.live?.followersTotal ??
    (typeof chartFollowers === "number" && chartFollowers > 0 ? chartFollowers : undefined);
  const channelSubscribers =
    platformIntegration?.live?.subscribersTotal ??
    (typeof chartSubscribers === "number" && chartSubscribers > 0
      ? chartSubscribers
      : undefined);
  const channelViewerCount = platformIntegration?.live?.viewerCount ?? 0;
  const channelEmotes = (platformIntegration?.live?.emotes ?? []).slice(
    0,
    STUDIO_EMOTE_RENDER_LIMIT,
  );
  const channelFollowersList = (platformIntegration?.live?.followers ?? []).slice(
    0,
    STUDIO_FOLLOWER_RENDER_LIMIT,
  );
  const channelDetails = (platformIntegration?.live?.channelDetails ?? []).slice(
    0,
    STUDIO_CHANNEL_DETAIL_RENDER_LIMIT,
  );
  const kickRewards = (toolData?.kickRewards ?? platformIntegration?.live?.rewards ?? [])
    .slice(0, 15);
  const kickRewardRedemptions = (
    toolData?.kickRewardRedemptions ??
    platformIntegration?.live?.rewardRedemptions ??
    []
  ).slice(0, 25);
  const topClips = (
    (toolData?.topClips ??
      platformIntegration?.live?.recentBroadcasts ??
      []) as StudioTopClip[]
  )
    .slice()
    .sort(
      (first, second) =>
        Math.max(Number(second.views ?? 0), Number(second.viewerCount ?? 0)) -
        Math.max(Number(first.views ?? 0), Number(first.viewerCount ?? 0)),
    )
    .slice(0, 6);
  const thumbnailCount = [
    platformIntegration?.live?.streamThumbnailUrl,
    ...topClips.map((clip) => clip.thumbnailUrl || clip.categoryImageUrl),
  ].filter(Boolean).length;
  const unavailableStat =
    platform.id === "kick"
      ? platformIntegration?.connected
        ? "No data"
        : "Pending"
      : platform.id === "twitch"
        ? "Pending"
        : "No data";
  const channelStats = [
    {
      id: "followers",
      label: "Total followers",
      value:
        typeof channelFollowers === "number"
          ? formatCount(channelFollowers)
          : unavailableStat,
      icon: UserPlus,
      ready: typeof channelFollowers === "number",
    },
    {
      id: "subscribers",
      label: "Total subscribers",
      value:
        typeof channelSubscribers === "number"
          ? formatCount(channelSubscribers)
          : unavailableStat,
      icon: Users,
      ready: typeof channelSubscribers === "number",
    },
    {
      id: "viewers",
      label: "Live viewers",
      value: platformIntegration?.live?.isLive
        ? formatCount(channelViewerCount)
        : "Offline",
      icon: RadioTower,
      ready: Boolean(platformIntegration?.live),
    },
    {
      id: "thumbs",
      label: "Thumbs / clips",
      value: thumbnailCount ? String(thumbnailCount) : unavailableStat,
      icon: ImageIcon,
      ready: thumbnailCount > 0,
    },
    {
      id: "rewards",
      label: "Channel rewards",
      value: kickRewards.length ? String(kickRewards.length) : unavailableStat,
      icon: Gift,
      ready: kickRewards.length > 0,
    },
    {
      id: "redemptions",
      label: "Reward requests",
      value: kickRewardRedemptions.length
        ? String(kickRewardRedemptions.length)
        : unavailableStat,
      icon: Ticket,
      ready: kickRewardRedemptions.length > 0,
    },
  ];
  const quizTotalVotes = Math.max(0, quiz?.totalVotes ?? 0);
  const quizIsOpen = quiz?.status === "open";
  const quizIsClosed = quiz?.status === "closed";
  const quizSecondsLeft =
    quiz?.autoCloseAt && quizIsOpen
      ? Math.max(0, Math.ceil((quiz.autoCloseAt - Date.now()) / 1000))
      : 0;

  return {
    counts,
    visibleLinks,
    visibleLiveChatters,
    visibleRecentChatters,
    visibleKickChat,
    liveAudienceTotal,
    channelAvatar,
    cleanStreamHandle,
    channelDisplayName,
    channelHandleLabel,
    shouldShowChannelHandle,
    channelFollowers,
    channelSubscribers,
    channelViewerCount,
    channelEmotes,
    channelFollowersList,
    channelDetails,
    kickRewards,
    kickRewardRedemptions,
    topClips,
    unavailableStat,
    channelStats,
    quizTotalVotes,
    quizIsOpen,
    quizIsClosed,
    quizSecondsLeft,
  };
}
