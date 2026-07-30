import type { Db } from "mongodb";
import type { AiAnalysis } from "../../models/AiAnalysis";
import type { ChatMetric } from "../../models/ChatMetric";
import type { StreamEvent } from "../../models/StreamEvent";
import type { StreamSnapshot } from "../../models/StreamSnapshot";
import type { AnalyticsPlatform } from "./analytics.types";

export function streamSnapshots(db: Db) {
  return db.collection<StreamSnapshot>("stream_snapshots");
}

export function streamEvents(db: Db) {
  return db.collection<StreamEvent>("stream_events");
}

export function chatMetrics(db: Db) {
  return db.collection<ChatMetric>("chat_metrics");
}

export function aiAnalyses(db: Db) {
  return db.collection<AiAnalysis>("ai_analyses");
}

export async function latestSnapshot(db: Db, creatorId: string, platform: AnalyticsPlatform) {
  return streamSnapshots(db).findOne(
    { creatorId, platform },
    { sort: { collectedAt: -1 } },
  );
}

export async function snapshotsSince(
  db: Db,
  creatorId: string,
  platform: AnalyticsPlatform,
  since: Date,
) {
  return streamSnapshots(db)
    .find({ creatorId, platform, collectedAt: { $gte: since } })
    .sort({ collectedAt: 1 })
    .limit(1500)
    .toArray();
}

export async function eventsSince(
  db: Db,
  creatorId: string,
  platform: AnalyticsPlatform,
  since: Date,
  limit = 100,
) {
  return streamEvents(db)
    .find({ creatorId, platform, createdAt: { $gte: since } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
}

export async function latestChatMetric(
  db: Db,
  creatorId: string,
  platform: AnalyticsPlatform,
) {
  return chatMetrics(db).findOne({ creatorId, platform }, { sort: { windowEnd: -1 } });
}

export async function latestAiAnalysis(
  db: Db,
  creatorId: string,
  platform: AnalyticsPlatform,
) {
  return aiAnalyses(db).findOne({ creatorId, platform }, { sort: { createdAt: -1 } });
}
