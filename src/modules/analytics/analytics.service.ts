import { getMongoDb } from "../../../lib/db/mongodb";
import type { AiAnalysis } from "../../models/AiAnalysis";
import type { ChatMetric } from "../../models/ChatMetric";
import type { StreamEvent } from "../../models/StreamEvent";
import type { StreamSnapshot } from "../../models/StreamSnapshot";
import {
  aiAnalyses,
  chatMetrics,
  eventsSince,
  latestAiAnalysis,
  latestChatMetric,
  latestSnapshot,
  snapshotsSince,
  streamEvents,
  streamSnapshots,
} from "./analytics.repository";
import type { AnalyticsPlatform, DashboardKickData } from "./analytics.types";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function saveStreamSnapshot(snapshot: StreamSnapshot) {
  const db = await getMongoDb();
  await streamSnapshots(db).insertOne(snapshot);
}

export async function saveStreamEvent(event: StreamEvent) {
  const db = await getMongoDb();
  const externalEventId = event.metadata?.externalEventId;
  if (!externalEventId) return streamEvents(db).insertOne(event);
  await streamEvents(db).updateOne(
    { creatorId: event.creatorId, platform: event.platform, "metadata.externalEventId": externalEventId },
    { $setOnInsert: event },
    { upsert: true },
  );
}

export async function calculateChatMetric(
  creatorId: string,
  platform: AnalyticsPlatform,
  windowEnd = new Date(),
) {
  const db = await getMongoDb();
  const windowStart = new Date(windowEnd.getTime() - 60_000);
  const rows = await streamEvents(db)
    .find({ creatorId, platform, type: "chat_message", createdAt: { $gte: windowStart, $lte: windowEnd } })
    .project<{ username?: string }>({ username: 1 })
    .toArray();
  const metric = buildChatMetric(creatorId, platform, rows, windowStart, windowEnd);
  await chatMetrics(db).insertOne(metric);
  return metric;
}

export async function getKickDashboardData(creatorId: string): Promise<DashboardKickData> {
  const db = await getMongoDb();
  const platform = "kick";
  const since = new Date(Date.now() - DAY_MS);
  const [latest, snapshots, events, chatSpeed, aiAnalysis] = await Promise.all([
    latestSnapshot(db, creatorId, platform),
    snapshotsSince(db, creatorId, platform, since),
    eventsSince(db, creatorId, platform, since, 80),
    latestChatMetric(db, creatorId, platform),
    latestAiAnalysis(db, creatorId, platform),
  ]);
  return {
    latestSnapshot: latest ? publicSnapshot(latest) : null,
    last24hSnapshots: snapshots.map(snapshotPoint),
    recentEvents: events.map(publicEvent),
    chatSpeed: {
      messagesPerMinute: chatSpeed?.messagesPerMinute ?? 0,
      uniqueChatterCount: chatSpeed?.uniqueChatterCount ?? 0,
    },
    todayStats: todayStats(events),
    growth: growthStats(snapshots),
    viewerStats: viewerStats(snapshots),
    aiAnalysis: publicAiAnalysis(aiAnalysis),
  };
}

export async function saveAiAnalysis(analysis: AiAnalysis) {
  const db = await getMongoDb();
  await aiAnalyses(db).insertOne(analysis);
}

function buildChatMetric(
  creatorId: string,
  platform: AnalyticsPlatform,
  rows: Array<{ username?: string }>,
  windowStart: Date,
  windowEnd: Date,
): ChatMetric {
  const unique = new Set(rows.map((row) => row.username ?? "").filter(Boolean));
  return {
    creatorId,
    platform,
    windowStart,
    windowEnd,
    messageCount: rows.length,
    uniqueChatterCount: unique.size,
    messagesPerMinute: rows.length,
    createdAt: new Date(),
  };
}

function publicSnapshot(snapshot: StreamSnapshot) {
  return { ...snapshot, collectedAt: snapshot.collectedAt.toISOString() };
}

function snapshotPoint(snapshot: StreamSnapshot) {
  return {
    time: snapshot.collectedAt.toISOString().slice(11, 16),
    viewerCount: snapshot.viewerCount,
    followersCount: snapshot.followersCount,
    subscriberCount: snapshot.subscriberCount,
  };
}

function publicEvent(event: StreamEvent) {
  return { ...event, createdAt: event.createdAt.toISOString() };
}

function todayStats(events: StreamEvent[]) {
  return {
    subsToday: events.filter((event) => event.type === "new_subscriber").length,
    giftsToday: events.reduce((total, event) => total + (event.giftCount ?? 0), 0),
    kicksToday: events.filter((event) => event.type === "kick").length,
    supportToday: events.reduce((total, event) => total + (event.amount ?? 0), 0),
  };
}

function growthStats(snapshots: StreamSnapshot[]) {
  const first = snapshots[0];
  const last = snapshots.at(-1);
  return {
    followersGrowth: Math.max(0, (last?.followersCount ?? 0) - (first?.followersCount ?? 0)),
    subscriberGrowth: Math.max(0, (last?.subscriberCount ?? 0) - (first?.subscriberCount ?? 0)),
  };
}

function viewerStats(snapshots: StreamSnapshot[]) {
  const viewers = snapshots.map((snapshot) => snapshot.viewerCount);
  return {
    peakViewers: viewers.length ? Math.max(...viewers) : 0,
    avgViewers: viewers.length
      ? Math.round(viewers.reduce((sum, value) => sum + value, 0) / viewers.length)
      : 0,
  };
}

function publicAiAnalysis(analysis: Awaited<ReturnType<typeof latestAiAnalysis>>) {
  return {
    summary: analysis?.summary ?? "",
    strengths: analysis?.strengths ?? [],
    weaknesses: analysis?.weaknesses ?? [],
    suggestions: analysis?.suggestions ?? [],
    bestStreamingTimes: analysis?.bestStreamingTimes ?? [],
    chatInsights: analysis?.chatInsights ?? [],
    growthTips: analysis?.growthTips ?? [],
  };
}
