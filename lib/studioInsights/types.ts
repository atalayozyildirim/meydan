export type StudioInsight = {
  id: string;
  tone: "positive" | "neutral" | "warning";
  title: string;
  detail: string;
};

export type StudioStrategySection = {
  id: "peak" | "chat" | "actions";
  heading: string;
  body: string;
  bullets?: string[];
};

export type StudioStrategyRawData = {
  streamerName?: string;
  platformLabel?: string;
  category?: string;
  durationHours?: number;
  averageViewers?: number;
  peakViewers?: number;
  followersGained?: number;
  subscribersGained?: number;
  gifts?: number;
  giftValue?: number;
  platformRevenueTotal?: number;
  platformRevenueLabel?: string;
  platformGiftLabel?: string;
  streamsCount?: number;
  activeDays?: number;
  totalFollowers?: number;
  totalSubscribers?: number;
  liveViewers?: number;
  chatMessages?: number;
  commands?: number;
  capturedLinks?: number;
  pendingLinks?: number;
  approvedLinks?: number;
  hiddenLinks?: number;
  uniqueChatters?: number;
  messagesPerMinute?: number;
  retentionRate?: number;
  conversionRate?: number;
  topTerms?: string[];
  peakChatSnapshot?: string[];
  daily?: Array<{
    date: string;
    chatMessages: number;
    peakViewers: number;
    newFollowers: number;
    newSubscribers: number;
    streamMinutes: number;
  }>;
};

export type StudioStrategyTone = "positive" | "neutral" | "warning";

export type StudioStrategyKpi = {
  id: string;
  label: string;
  value: string;
  detail: string;
  badge: "Düşük" | "Normal" | "Yüksek" | "Sıçrama" | "Veri yok";
  tone: StudioStrategyTone;
};

export type StudioStrategySignal = {
  id: string;
  label: string;
  tone: StudioStrategyTone;
};

export type StudioStrategyDashboard = {
  overview: {
    score: number;
    verdict: string;
    dataCoverage: string;
    usedSignals: string[];
  };
  metrics: StudioStrategyKpi[];
  signals: StudioStrategySignal[];
  charts: {
    engagementMix: Array<{
      label: string;
      value: number;
      display: string;
      tone: StudioStrategyTone;
    }>;
    growthFunnel: Array<{
      label: string;
      value: number;
      display: string;
      tone: StudioStrategyTone;
    }>;
    dailyTrend: Array<{
      label: string;
      value: number;
      display: string;
      tone: StudioStrategyTone;
    }>;
  };
  risks: Array<{
    title: string;
    detail: string;
    tone: StudioStrategyTone;
  }>;
  peak: {
    summary: string;
    evidence: string[];
    confidence: string;
    tone: StudioStrategyTone;
  };
  chat: {
    summary: string;
    intensity: string;
    mood: string;
    evidence: string[];
    tone: StudioStrategyTone;
  };
  actions: Array<{
    title: string;
    when: string;
    impact: string;
  }>;
};

export type InsightInput = {
  platformLabel?: string;
  chatMessages: number;
  commands: number;
  capturedLinks: number;
  pendingLinks: number;
  engagementScore: number;
  recentMessages: Array<{ message?: string }>;
  streamsCount?: number;
  newSubscribers?: number;
  newFollowers?: number;
  gifts?: number;
  bestDaySubs?: number;
};
