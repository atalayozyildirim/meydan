export type AiAnalysis = {
  creatorId: string;
  platform: "kick" | "twitch";
  summary: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  bestStreamingTimes: string[];
  chatInsights: string[];
  growthTips: string[];
  createdAt: Date;
};
