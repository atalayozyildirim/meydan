import type { AiAnalysis } from "../../models/AiAnalysis";
import type { ChatMetric } from "../../models/ChatMetric";
import type { StreamEvent } from "../../models/StreamEvent";
import type { StreamSnapshot } from "../../models/StreamSnapshot";

export type AnalyticsPlatform = "kick" | "twitch";

export type DashboardKickData = {
  latestSnapshot: PublicSnapshot | null;
  last24hSnapshots: PublicSnapshotPoint[];
  recentEvents: PublicStreamEvent[];
  chatSpeed: Pick<ChatMetric, "messagesPerMinute" | "uniqueChatterCount">;
  todayStats: {
    subsToday: number;
    giftsToday: number;
    kicksToday: number;
    supportToday: number;
  };
  growth: {
    followersGrowth: number;
    subscriberGrowth: number;
  };
  viewerStats: {
    peakViewers: number;
    avgViewers: number;
  };
  aiAnalysis: PublicAiAnalysis;
};

export type PublicSnapshot = Omit<StreamSnapshot, "createdAt" | "collectedAt"> & {
  collectedAt: string;
};

export type PublicSnapshotPoint = {
  time: string;
  viewerCount: number;
  followersCount: number;
  subscriberCount: number;
};

export type PublicStreamEvent = Omit<StreamEvent, "createdAt"> & {
  createdAt: string;
};

export type PublicAiAnalysis = Omit<AiAnalysis, "createdAt" | "creatorId" | "platform">;
