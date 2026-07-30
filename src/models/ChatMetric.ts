export type ChatMetric = {
  creatorId: string;
  platform: "kick" | "twitch";
  windowStart: Date;
  windowEnd: Date;
  messageCount: number;
  uniqueChatterCount: number;
  messagesPerMinute: number;
  createdAt: Date;
};
