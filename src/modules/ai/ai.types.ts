import type { AiAnalysis } from "../../models/AiAnalysis";

export type CreatorAnalysis = Omit<AiAnalysis, "creatorId" | "platform" | "createdAt">;

export type CreatorAnalysisContext = {
  avgViewers: number;
  peakViewers: number;
  followersGrowth: number;
  subscriberGrowth: number;
  messagesPerMinute: number;
  mostActiveChatTimes: string[];
  topEvents: string[];
  streamTitles: string[];
  categories: string[];
  supportAmount: number;
};
