import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import { collectKickSnapshot } from "./kick.service";

let timer: ReturnType<typeof setInterval> | null = null;
let running = false;

export async function collectConnectedKickSnapshotsOnce() {
  if (!hasMongoConfig() || running) return;
  running = true;
  try {
    const db = await getMongoDb();
    const limit = Math.max(1, Number(process.env.KICK_ANALYTICS_PROFILE_LIMIT ?? 80));
    const rows = await db
      .collection<{ uid: string }>("platform_connections")
      .find({ provider: "kick", status: "connected" }, { projection: { uid: 1 } })
      .limit(limit)
      .toArray();
    for (const row of rows) {
      await collectKickSnapshot(row.uid).catch((error) => {
        console.error("kick snapshot collection failed", row.uid, error);
      });
    }
  } finally {
    running = false;
  }
}

export function bootstrapKickAnalyticsCollector() {
  if (timer || process.env.KICK_ANALYTICS_COLLECTOR_ENABLED === "0") return;
  const intervalMs = Math.max(
    60_000,
    Number(process.env.KICK_ANALYTICS_INTERVAL_MS ?? 60_000),
  );
  void collectConnectedKickSnapshotsOnce().catch(() => null);
  timer = setInterval(() => {
    void collectConnectedKickSnapshotsOnce().catch(() => null);
  }, intervalMs);
}
