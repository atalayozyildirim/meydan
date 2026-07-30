import type { Db } from "mongodb";
import type { PlatformIntegrationStatus } from "../../../lib/platformApis";
import type { StreamPlatformConfig } from "../../../lib/studio/studioPlatform";

export type DashboardDailyMetric = {
  date: string;
  chatMessages: number;
  commands: number;
  capturedLinks: number;
  supportAmount: number;
  fireAmount: number;
};

export type DashboardEvent = Record<string, unknown> & {
  platform?: string;
  createdAt?: unknown;
  command?: string;
  message?: string;
};

export type DashboardCreatorLinks = {
  primaryPlatform?: string;
  kickUsername?: string;
  twitchUsername?: string;
};

export type DashboardRepositoryInput = {
  db: Db;
  uid: string;
  since: Date;
};

export type DashboardRequest = {
  uid: string;
  requestedPlatform: string;
};

export type DashboardContext = DashboardRepositoryInput & {
  platform: StreamPlatformConfig;
};

export type DashboardPlatformData = {
  integration: PlatformIntegrationStatus;
  liveChatters: {
    source: "twitch_api" | "recent_chat";
    label: string;
    total: number;
    visible: number;
    limited: boolean;
    chatters: Array<Record<string, unknown>>;
  };
  snapshotEvents: DashboardEvent[];
};
