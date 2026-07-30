export type PlatformEventKind =
  | "follow"
  | "sub"
  | "gift"
  | "raid"
  | "viewer"
  | "chat"
  | "stream_start"
  | "stream_end"
  | "unknown";

export type PlatformDailyPoint = {
  date: string;
  streamsCount: number;
  averageViewers: number;
  newFollowers: number;
  newSubscribers: number;
  gifts: number;
  giftValue: number;
  peakViewers: number;
  chatMessages: number;
  uniqueChatters: number;
  raids: number;
  streamMinutes: number;
};

export type StreamSessionMetrics = {
  id: string;
  date: string;
  startedAt: string;
  endedAt: string;
  title?: string;
  categoryName?: string;
  categoryImageUrl?: string;
  durationMinutes: number;
  averageViewers: number;
  newFollowers: number;
  newSubscribers: number;
  gifts: number;
  giftValue: number;
  peakViewers: number;
  chatMessages: number;
  uniqueChatters: number;
  raids: number;
};

export type DailyBroadcastDetail = {
  date: string;
  dayLabel: string;
  streamsCount: number;
  averageViewers: number;
  newFollowers: number;
  newSubscribers: number;
  gifts: number;
  giftValue: number;
  peakViewers: number;
  chatMessages: number;
  uniqueChatters: number;
  raids: number;
  streamMinutes: number;
  sessions: StreamSessionMetrics[];
};

export type PlatformChartsTotals = {
  streamsCount: number;
  averageViewers: number;
  newFollowers: number;
  newSubscribers: number;
  gifts: number;
  giftValue: number;
  peakViewers: number;
  chatMessages: number;
  uniqueChatters: number;
  raids: number;
  streamMinutes: number;
};

export type PlatformChartsPayload = {
  windowDays: number;
  profileSummary: {
    followers: number;
    peakViewers: number;
    peakViewersDate?: string;
    averageViewers: number;
    airtimeMinutes: number;
    airtimeMinutesPerDay: number;
    activeDays: number;
  };
  categories: Array<{
    id: string;
    name: string;
    imageUrl?: string;
    streamCount: number;
    airtimeMinutes: number;
    averageViewers: number;
    peakViewers: number;
    chatMessages: number;
    uniqueChatters: number;
    lastStreamAt?: string;
    topStreamTitle?: string;
    share: number;
  }>;
  totals: PlatformChartsTotals;
  daily: PlatformDailyPoint[];
  dailyDetail: DailyBroadcastDetail[];
  recentEvents: Array<{
    id: string;
    kind: PlatformEventKind;
    viewerName?: string;
    message?: string;
    giftCount?: number;
    giftValue?: number;
    viewerCount?: number;
    createdAt?: string;
  }>;
  metricLabels: {
    followers: string;
    subscribers: string;
    gifts: string;
    viewers: string;
    chat: string;
    streams: string;
  };
};

export type MeydanFirePayload = {
  windowDays: number;
  receivedFire: number;
  supportReceived: number;
  grossTotal: number;
  daily: Array<{ date: string; fireAmount: number; supportAmount: number }>;
};

export type RawChatEvent = {
  _id?: { toString(): string };
  message?: string;
  command?: string;
  viewerName?: string;
  eventType?: string;
  title?: string;
  categoryName?: string;
  categoryId?: string;
  category?: string;
  gameName?: string;
  categoryImageUrl?: string;
  categoryTags?: string[];
  gameImageUrl?: string;
  imageUrl?: string;
  followersTotal?: number;
  subscribersTotal?: number;
  canceledSubscribersTotal?: number;
  giftCount?: number;
  giftAmount?: number;
  viewerCount?: number;
  createdAt?: Date;
};
