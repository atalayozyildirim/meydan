import type { Db } from "mongodb";
import { repairProfileCreatorLinks } from "../creator/creatorLinksRepair";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { resolvePlatformIntegration } from "../platformApis";
import { resolveStreamPlatform, type StreamPlatformConfig } from "./studioPlatform";

type SnapshotProfile = {
  uid: string;
  displayName?: string;
  role?: string;
  influencerApprovedAt?: string;
  creatorLinks?: {
    primaryPlatform?: string;
    kickUsername?: string;
    twitchUsername?: string;
  };
};

export type PlatformStreamSnapshot = {
  creatorId: string;
  platform: string;
  handle?: string;
  displayName?: string;
  isLive: boolean;
  viewerCount: number;
  followersTotal?: number;
  subscribersTotal?: number;
  canceledSubscribersTotal?: number;
  title?: string;
  categoryName?: string;
  categoryId?: string;
  categoryImageUrl?: string;
  categoryTags?: string[];
  capturedAt: Date;
  createdAt: Date;
  day: string;
};

let collectorTimer: ReturnType<typeof setInterval> | null = null;
let collectorRunning = false;

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function cleanText(value: unknown, maxLength = 180) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function uniquePlatforms(profile: SnapshotProfile) {
  const links = profile.creatorLinks ?? {};
  const candidates: StreamPlatformConfig[] = [];
  if (links.kickUsername) {
    candidates.push(resolveStreamPlatform({ ...links, primaryPlatform: "kick" }));
  }
  if (links.twitchUsername) {
    candidates.push(resolveStreamPlatform({ ...links, primaryPlatform: "twitch" }));
  }
  if (!candidates.length) candidates.push(resolveStreamPlatform(links));

  const seen = new Set<string>();
  return candidates.filter((platform) => {
    const key = `${platform.id}:${platform.handle ?? ""}`;
    if (!platform.handle || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function loadCreatorProfiles(db: Db, limit: number) {
  return db
    .collection<SnapshotProfile>("profiles")
    .find(
      {
        isBanned: { $ne: true },
        $or: [
          { role: "influencer" },
          { influencerApprovedAt: { $exists: true } },
          { "creatorLinks.kickUsername": { $exists: true, $ne: "" } },
          { "creatorLinks.twitchUsername": { $exists: true, $ne: "" } },
        ],
      },
      {
        projection: {
          uid: 1,
          displayName: 1,
          role: 1,
          influencerApprovedAt: 1,
          creatorLinks: 1,
        },
      },
    )
    .limit(limit)
    .toArray();
}

export function snapshotToChartEvent(snapshot: PlatformStreamSnapshot) {
  return {
    _id: `${snapshot.creatorId}:${snapshot.platform}:${snapshot.capturedAt.getTime()}`,
    platform: snapshot.platform,
    eventType: snapshot.isLive ? "viewer" : "stream_end",
    viewerName: "Platform API",
    message: snapshot.title || snapshot.categoryName || "Live snapshot",
    viewerCount: snapshot.viewerCount,
    followersTotal: snapshot.followersTotal,
    subscribersTotal: snapshot.subscribersTotal,
    canceledSubscribersTotal: snapshot.canceledSubscribersTotal,
    title: snapshot.title,
    categoryName: snapshot.categoryName,
    categoryId: snapshot.categoryId,
    categoryImageUrl: snapshot.categoryImageUrl,
    categoryTags: snapshot.categoryTags,
    createdAt: snapshot.capturedAt,
  };
}

export async function loadPlatformStreamSnapshots(input: {
  db: Db;
  creatorId: string;
  platform: string;
  since: Date;
}) {
  const rows = await input.db
    .collection<PlatformStreamSnapshot>("platform_stream_snapshots")
    .find({
      creatorId: input.creatorId,
      platform: input.platform,
      capturedAt: { $gte: input.since },
    })
    .sort({ capturedAt: 1 })
    .limit(5000)
    .toArray();
  return rows.map(snapshotToChartEvent);
}

export async function collectStudioSnapshotsOnce() {
  if (!hasMongoConfig() || collectorRunning) return;
  collectorRunning = true;
  try {
    const db = await getMongoDb();
    const limit = Math.max(1, Number(process.env.STUDIO_SNAPSHOT_PROFILE_LIMIT ?? 80));
    const profiles = await loadCreatorProfiles(db, limit);
    const now = new Date();
    const docs: PlatformStreamSnapshot[] = [];

    for (const profile of profiles) {
      const creatorLinks = await repairProfileCreatorLinks(
        profile.uid,
        profile.creatorLinks,
      ).catch(() => profile.creatorLinks);
      for (const platform of uniquePlatforms({ ...profile, creatorLinks })) {
        const integration = await resolvePlatformIntegration(
          platform,
          profile.uid,
        ).catch(() => null);
        const live = integration?.live;
        if (!live || !integration.liveApiReady) continue;
        docs.push({
          creatorId: profile.uid,
          platform: platform.id,
          handle: platform.handle,
          displayName: cleanText(profile.displayName, 120) || undefined,
          isLive: Boolean(live.isLive),
          viewerCount: Math.max(0, Math.round(Number(live.viewerCount ?? 0))),
          followersTotal:
            typeof live.followersTotal === "number"
              ? Math.max(0, Math.round(live.followersTotal))
              : undefined,
          subscribersTotal:
            typeof live.subscribersTotal === "number"
              ? Math.max(0, Math.round(live.subscribersTotal))
              : undefined,
          canceledSubscribersTotal:
            typeof live.canceledSubscribersTotal === "number"
              ? Math.max(0, Math.round(live.canceledSubscribersTotal))
              : undefined,
          title: cleanText(live.title, 180) || undefined,
          categoryName: cleanText(live.categoryName, 120) || undefined,
          categoryId: cleanText(live.categoryId, 80) || undefined,
          categoryImageUrl: cleanText(live.categoryImageUrl, 500) || undefined,
          categoryTags: Array.isArray(live.categoryTags)
            ? live.categoryTags.map((tag) => cleanText(tag, 60)).filter(Boolean)
            : undefined,
          capturedAt: now,
          createdAt: now,
          day: dayKey(now),
        });
      }
    }

    if (docs.length) {
      await db
        .collection<PlatformStreamSnapshot>("platform_stream_snapshots")
        .insertMany(docs);
    }
  } finally {
    collectorRunning = false;
  }
}

export function bootstrapStudioSnapshotCollector() {
  if (collectorTimer || process.env.STUDIO_SNAPSHOT_COLLECTOR_ENABLED === "0") return;
  const intervalMs = Math.max(
    60_000,
    Number(process.env.STUDIO_SNAPSHOT_INTERVAL_MS ?? 5 * 60_000),
  );
  void collectStudioSnapshotsOnce().catch(() => null);
  collectorTimer = setInterval(() => {
    void collectStudioSnapshotsOnce().catch(() => null);
  }, intervalMs);
}
