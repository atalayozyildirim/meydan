export type StreamPlatformId = "kick" | "twitch" | "youtube" | "custom";

export type StreamPlatformConfig = {
  id: StreamPlatformId;
  label: string;
  handle?: string;
  accent: string;
  accentSoft: string;
  chatLabel: string;
  viewerLabel: string;
  apiEnvKeys: string[];
  dataSource: "kick_chat" | "platform_api";
};

const PLATFORMS: Record<StreamPlatformId, Omit<StreamPlatformConfig, "handle">> = {
  kick: {
    id: "kick",
    label: "Kick",
    accent: "#53fc18",
    accentSoft: "rgba(83, 252, 24, 0.14)",
    chatLabel: "Kick sohbet",
    viewerLabel: "Kick izleyici",
    apiEnvKeys: ["KICK_CLIENT_ID", "KICK_CLIENT_SECRET", "KICK_CHAT_BOT_SECRET"],
    dataSource: "kick_chat",
  },
  twitch: {
    id: "twitch",
    label: "Twitch",
    accent: "#9146ff",
    accentSoft: "rgba(145, 70, 255, 0.14)",
    chatLabel: "Twitch sohbet",
    viewerLabel: "Twitch izleyici",
    apiEnvKeys: ["TWITCH_CLIENT_ID", "TWITCH_CLIENT_SECRET", "TWITCH_ACCESS_TOKEN"],
    dataSource: "platform_api",
  },
  youtube: {
    id: "youtube",
    label: "YouTube",
    accent: "#ff0000",
    accentSoft: "rgba(255, 0, 0, 0.12)",
    chatLabel: "YouTube canlı sohbet",
    viewerLabel: "YouTube izleyici",
    apiEnvKeys: ["YOUTUBE_DATA_API_KEY"],
    dataSource: "platform_api",
  },
  custom: {
    id: "custom",
    label: "Yayın",
    accent: "#1d9bf0",
    accentSoft: "rgba(29, 155, 240, 0.12)",
    chatLabel: "Sohbet",
    viewerLabel: "İzleyici",
    apiEnvKeys: ["KICK_CHAT_BOT_SECRET"],
    dataSource: "kick_chat",
  },
};

export function resolveStreamPlatform(input?: {
  primaryPlatform?: string;
  kickUsername?: string;
  twitchUsername?: string;
}): StreamPlatformConfig {
  const raw = (input?.primaryPlatform ?? "").trim().toLowerCase();
  let id: StreamPlatformId;
  if (raw === "twitch") id = "twitch";
  else if (raw === "youtube") id = "youtube";
  else if (raw === "kick") id = "kick";
  else if (input?.twitchUsername && !input?.kickUsername) id = "twitch";
  else if (input?.kickUsername && !input?.twitchUsername) id = "kick";
  else id = "kick";
  const base = PLATFORMS[id];
  const handle =
    id === "twitch"
      ? input?.twitchUsername
      : id === "kick"
        ? input?.kickUsername
        : undefined;
  return { ...base, handle };
}

export function platformApiStatus(platform: StreamPlatformConfig) {
  const ready = platform.apiEnvKeys.some((key) => Boolean(process.env[key]?.trim()));
  return {
    ready,
    missing: platform.apiEnvKeys.filter((key) => !process.env[key]?.trim()),
  };
}
