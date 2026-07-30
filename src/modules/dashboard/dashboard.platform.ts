import type { Db } from "mongodb";
import { resolveLiveChatters } from "../../../lib/platformApis/liveChatters";
import {
  resolvePlatformIntegration,
  type PlatformIntegrationStatus,
} from "../../../lib/platformApis";
import {
  getConnectedProvider,
  shouldRetryKickEventSubscription,
  subscribeKickProviderEvents,
} from "../../../lib/platformApis/platformConnections";
import {
  ensureKickChatListener,
  ensureTwitchChatListener,
} from "../../../lib/providerChatRuntime/providerChatRuntime";
import { loadPlatformStreamSnapshots } from "../../../lib/studio/studioSnapshotCollector";
import {
  platformApiStatus,
  type StreamPlatformConfig,
} from "../../../lib/studio/studioPlatform";
import type { DashboardPlatformData } from "./dashboard.types";

export async function waitSoft<T>(
  task: Promise<T>,
  timeoutMs: number,
): Promise<T | null> {
  return Promise.race([
    task.then((value) => value).catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

export function fallbackPlatformIntegration(
  platform: StreamPlatformConfig,
): PlatformIntegrationStatus {
  const apiStatus = platformApiStatus(platform);
  return {
    platformId: platform.id,
    label: platform.label,
    ingestReady: apiStatus.ready,
    apiReady: apiStatus.ready,
    liveApiReady: apiStatus.ready,
  };
}

export function startPlatformRuntime(uid: string, platform: StreamPlatformConfig) {
  if (platform.id === "twitch") {
    void ensureTwitchChatListener(uid).catch(() => null);
    return;
  }
  if (platform.id !== "kick") return;
  void ensureKickChatListener(uid).catch(() => null);
  void getConnectedProvider(uid, "kick")
    .then((kickConnection) =>
      shouldRetryKickEventSubscription(kickConnection)
        ? subscribeKickProviderEvents(uid)
        : null,
    )
    .catch(() => null);
}

export async function loadDashboardPlatformData(input: {
  db: Db;
  uid: string;
  platform: StreamPlatformConfig;
  since: Date;
}): Promise<DashboardPlatformData> {
  const [integration, liveChatters, snapshotEvents] = await Promise.all([
    waitSoft(resolvePlatformIntegration(input.platform, input.uid), 5200),
    waitSoft(resolveLiveChatters(input.uid, input.platform.id), 4200),
    waitSoft(
      loadPlatformStreamSnapshots({
        db: input.db,
        creatorId: input.uid,
        platform: input.platform.id,
        since: input.since,
      }).catch(() => []),
      2200,
    ),
  ]);

  return {
    integration: integration ?? fallbackPlatformIntegration(input.platform),
    liveChatters: liveChatters ?? defaultLiveChatters(input.platform),
    snapshotEvents: snapshotEvents ?? [],
  };
}

function defaultLiveChatters(platform: StreamPlatformConfig) {
  return {
    source: "recent_chat" as const,
    label: platform.id === "kick" ? "Kick aktif chatters" : "Aktif chatters",
    total: 0,
    visible: 0,
    limited: false,
    chatters: [],
  };
}
