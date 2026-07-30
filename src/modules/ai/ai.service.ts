import { getMongoDb } from "../../../lib/db/mongodb";
import type { StreamEvent } from "../../models/StreamEvent";
import type { StreamSnapshot } from "../../models/StreamSnapshot";
import { saveAiAnalysis } from "../analytics/analytics.service";
import { chatMetrics, streamEvents, streamSnapshots } from "../analytics/analytics.repository";
import { requestCreatorAnalysis } from "./ai.client";
import { creatorAnalysisPrompt } from "./ai.prompts";
import type { CreatorAnalysisContext } from "./ai.types";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function generateCreatorAnalysis(
  creatorId: string,
  rawPlatform: "kick" | "twitch" = "kick",
) {
  const db = await getMongoDb();
  const since = new Date(Date.now() - DAY_MS);
  const platform = rawPlatform === "twitch" ? "twitch" : "kick";
  const [snapshots, events, metrics] = await Promise.all([
    streamSnapshots(db).find({ creatorId, platform, collectedAt: { $gte: since } }).toArray(),
    streamEvents(db).find({ creatorId, platform, createdAt: { $gte: since } }).toArray(),
    chatMetrics(db).find({ creatorId, platform, createdAt: { $gte: since } }).toArray(),
  ]);
  const analysis = await requestCreatorAnalysis(
    creatorAnalysisPrompt(buildContext(snapshots, events, metrics)),
  );
  const doc = {
    creatorId,
    platform: platform === "twitch" ? "twitch" as const : "kick" as const,
    ...analysis,
    createdAt: new Date(),
  };
  await saveAiAnalysis(doc);
  return analysis;
}

function buildContext(
  snapshots: StreamSnapshot[],
  events: StreamEvent[],
  metrics: Array<{ messagesPerMinute: number; windowEnd: Date }>,
): CreatorAnalysisContext {
  const viewers = snapshots.map((snapshot) => snapshot.viewerCount);
  return {
    avgViewers: average(viewers),
    peakViewers: viewers.length ? Math.max(...viewers) : 0,
    followersGrowth: growth(snapshots, "followersCount"),
    subscriberGrowth: growth(snapshots, "subscriberCount"),
    messagesPerMinute: average(metrics.map((metric) => metric.messagesPerMinute)),
    mostActiveChatTimes: activeTimes(metrics),
    topEvents: events.slice(0, 10).map((event) => `${event.type}:${event.username ?? ""}`),
    streamTitles: unique(snapshots.map((snapshot) => snapshot.title)),
    categories: unique(snapshots.map((snapshot) => snapshot.category)),
    supportAmount: events.reduce((total, event) => total + (event.amount ?? 0), 0),
  };
}

function average(values: number[]) {
  return values.length
    ? Math.round(values.reduce((total, value) => total + value, 0) / values.length)
    : 0;
}

function growth(snapshots: StreamSnapshot[], key: "followersCount" | "subscriberCount") {
  const first = snapshots[0]?.[key] ?? 0;
  const last = snapshots.at(-1)?.[key] ?? 0;
  return Math.max(0, last - first);
}

function activeTimes(metrics: Array<{ messagesPerMinute: number; windowEnd: Date }>) {
  return metrics
    .slice()
    .sort((a, b) => b.messagesPerMinute - a.messagesPerMinute)
    .slice(0, 5)
    .map((metric) => metric.windowEnd.toISOString().slice(11, 16));
}

function unique(values: Array<string | undefined>) {
  return Array.from(new Set(values.filter(Boolean) as string[])).slice(0, 8);
}
