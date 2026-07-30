import type { PlatformIntegrationStatus } from "../../lib/platformApis";
import type { PlatformChartsPayload } from "../../lib/platformApis/streamChartsAnalytics";

export type StudioTab = "overview" | "links" | "chat" | "giveaway" | "quiz";
export type StudioOverviewTab = "charts" | "daily" | "ai";

export type LiveLinkItem = {
  id: string;
  creatorId: string;
  viewerName?: string;
  message?: string;
  url: string;
  domain?: string;
  title?: string;
  status?: "pending" | "approved" | "hidden";
  pinned?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type StudioModerator = {
  uid: string;
  displayName?: string;
  username?: string;
  photoURL?: string;
  addedAt?: string;
};

export type StudioCreatorLinks = {
  channelName?: string;
  kickUsername?: string;
  twitchUsername?: string;
  youtubeUrl?: string;
  liveUrl?: string;
  primaryPlatform?: string;
};

export type StudioCreatorPreview = {
  displayName?: string;
  username?: string;
  photoURL?: string;
  creatorLinks?: StudioCreatorLinks;
};

export type StudioQuizSnapshot = {
  id: string;
  publicPath: string;
  creatorId: string;
  platform: string;
  question: string;
  correctOptionId?: string;
  status: "open" | "closed";
  options: Array<{ id: string; label: string; votes: number }>;
  totalVotes: number;
  votersCount: number;
  durationSeconds?: number;
  autoCloseAt?: number;
  leaderboard?: Array<{
    viewerName: string;
    optionId: string;
    correct?: boolean;
    score?: number;
    answeredAt: number;
  }>;
  createdAt: number;
  updatedAt: number;
  lastVote?: {
    viewerName: string;
    optionId: string;
    correct?: boolean;
    score?: number;
    votedAt: number;
  };
};

export type PlatformInfo = {
  id: string;
  label: string;
  handle?: string;
  accent: string;
  chatLabel: string;
  viewerLabel: string;
  dataSource: string;
  apiReady: boolean;
};

export type CreatorToolData = {
  profile?: {
    displayName?: string;
    creatorLinks?: StudioCreatorLinks;
  } | null;
  platformIntegration?: PlatformIntegrationStatus;
  streamAnalytics?: {
    windowDays: number;
    chatMessages: number;
    commands: number;
    capturedLinks: number;
    engagementScore: number;
    platform?: PlatformInfo;
    dailyMetrics?: Array<{
      date: string;
      chatMessages: number;
      commands: number;
      capturedLinks: number;
      supportAmount: number;
      fireAmount: number;
    }>;
  };
  summary?: {
    grossTotal: number;
    receivedFire: number;
    supportReceived: number;
  };
  platformCharts?: PlatformChartsPayload;
  topClips?: Array<{
    id: string;
    title?: string;
    startedAt?: string;
    durationMs?: number;
    viewerCount?: number;
    views?: number;
    categoryName?: string;
    categoryImageUrl?: string;
    thumbnailUrl?: string;
  }>;
  kickRewards?: Array<{
    id: string;
    title: string;
    cost: number;
    description?: string;
    backgroundColor?: string;
    enabled?: boolean;
    paused?: boolean;
    userInputRequired?: boolean;
  }>;
  kickRewardRedemptions?: Array<{
    id: string;
    rewardId?: string;
    rewardTitle?: string;
    username?: string;
    userInput?: string;
    status?: string;
    redeemedAt?: string;
  }>;
  kickChat?: Array<{
    id: string;
    viewerName?: string;
    message?: string;
    command?: string;
    createdAt?: string;
  }>;
  kickChatTotal?: number;
  chatters?: Array<{
    id?: string;
    viewerName?: string;
    messages?: number;
    lastMessage?: string;
    lastSeenAt?: string;
    platform?: string;
  }>;
  chattersTotal?: number;
  liveChatters?: {
    source?: "twitch_api" | "recent_chat";
    label?: string;
    total?: number;
    visible?: number;
    limited?: boolean;
    chatters?: Array<{
      id?: string;
      viewerName?: string;
      source?: "twitch_api" | "recent_chat";
      lastSeenAt?: string;
    }>;
  };
  topSupporters?: Array<{ id: string; senderName?: string; total: number }>;
};

export type StudioRealtimeEvent = {
  type?: string;
  creatorId?: string;
  platform?: string;
  hasLinks?: boolean;
  giveawayChanged?: boolean;
  quiz?: StudioQuizSnapshot | null;
};

export type WebAiState = {
  status: "idle" | "loading" | "running" | "ready" | "error";
  markdown: string;
  error: string;
  model: string;
  progress: number;
  detail: string;
};
