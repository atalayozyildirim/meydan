import type { CreatorAnalysisContext } from "./ai.types";

export function creatorAnalysisPrompt(context: CreatorAnalysisContext) {
  return [
    "Kick/Twitch creator dashboard icin kisa, uygulanabilir bir analiz uret.",
    "Sadece gecerli JSON don. Markdown kullanma.",
    "JSON alanlari: summary, strengths, weaknesses, suggestions, growthTips, chatInsights, bestStreamingTimes.",
    `Context: ${JSON.stringify(context)}`,
  ].join("\n");
}
