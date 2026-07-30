import type { StudioStrategyTone } from "../../lib/studio/studioInsights";
import {
  resolveStreamPlatform,
  type StreamPlatformConfig,
} from "../../lib/studio/studioPlatform";
import type { CreatorToolData, LiveLinkItem, PlatformInfo } from "./dashboardTypes";

export const COMMUNITY_NAME_MAX_LENGTH = 30;
export const STUDIO_LINK_RENDER_LIMIT = 120;
export const STUDIO_CHATTER_RENDER_LIMIT = 120;
export const STUDIO_CHAT_MESSAGE_RENDER_LIMIT = 80;
export const STUDIO_REALTIME_REFRESH_MS = 2500;
export const STUDIO_EMOTE_RENDER_LIMIT = 10;
export const STUDIO_FOLLOWER_RENDER_LIMIT = 24;
export const STUDIO_CHANNEL_DETAIL_RENDER_LIMIT = 160;
export const PLATFORM_LOGIN_INTENT_KEY = "meydan:platform-login-intent";

export function compactList<T>(
  value: T[] | null | undefined,
  limit: number,
  knownTotal?: number,
) {
  const source = Array.isArray(value) ? value : [];
  const items = source.slice(0, limit);
  const total = Math.max(source.length, Math.floor(Number(knownTotal ?? 0)));
  return {
    items,
    total,
    hidden: Math.max(0, total - items.length),
  };
}

export function formatCount(value: number) {
  return new Intl.NumberFormat("en-US").format(Math.max(0, value));
}

export function getHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function linkStorageKey(creatorId: string, platformId: string) {
  return `meydan:studio-links:${creatorId || "default"}:${platformId || "kick"}`;
}

export function linksPopoutHref(
  creatorId: string,
  platformId: string,
  channelTitle: string,
) {
  const params = new URLSearchParams({
    creatorId: creatorId || "default",
    platform: platformId || "kick",
  });
  if (channelTitle) params.set("title", channelTitle);
  return `/broadcaster/links-popout?${params.toString()}`;
}

export function platformChannelTitle(platformLabel: string, handle?: string) {
  const cleanHandle = handle?.replace(/^@+/, "").trim();
  return cleanHandle ? `${platformLabel} @${cleanHandle}` : `${platformLabel} channel`;
}

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

export function readLocalLinks(creatorId: string, platformId: string) {
  if (typeof window === "undefined") return [] as LiveLinkItem[];
  try {
    const payload = JSON.parse(
      window.localStorage.getItem(linkStorageKey(creatorId, platformId)) || "[]",
    ) as LiveLinkItem[];
    return Array.isArray(payload) ? payload : [];
  } catch {
    return [];
  }
}

export function writeLocalLinks(
  creatorId: string,
  platformId: string,
  nextLinks: LiveLinkItem[],
) {
  if (typeof window === "undefined") return;
  const sorted = [...nextLinks]
    .sort((first, second) => {
      if (first.pinned !== second.pinned) return first.pinned ? -1 : 1;
      return (
        new Date(second.createdAt ?? 0).getTime() -
        new Date(first.createdAt ?? 0).getTime()
      );
    })
    .slice(0, 120);
  window.localStorage.setItem(
    linkStorageKey(creatorId, platformId),
    JSON.stringify(sorted),
  );
}

export function extractLocalLinks(
  creatorId: string,
  platformId: string,
  messages: NonNullable<CreatorToolData["kickChat"]>,
) {
  const urlPattern = /https?:\/\/[^\s<>"')]+/gi;
  const existingByUrl = new Map(
    readLocalLinks(creatorId, platformId).map((item) => [item.url, item]),
  );
  let changed = false;

  messages.forEach((message) => {
    const text = message.message ?? "";
    const urls = text.match(urlPattern) ?? [];
    urls.forEach((rawUrl) => {
      const url = rawUrl.replace(/[.,!?;:]+$/, "");
      if (existingByUrl.has(url)) return;
      const host = getHost(url);
      existingByUrl.set(url, {
        id: `local-${hashText(`${creatorId}:${platformId}:${url}`)}`,
        creatorId,
        viewerName: message.viewerName,
        message: text,
        url,
        domain: host,
        title: url.replace(/^https?:\/\//, ""),
        status: "pending",
        createdAt: message.createdAt ?? new Date().toISOString(),
      });
      changed = true;
    });
  });

  const nextLinks = Array.from(existingByUrl.values());
  if (changed) writeLocalLinks(creatorId, platformId, nextLinks);
  return readLocalLinks(creatorId, platformId);
}

export function toPlatformConfig(
  info?: PlatformInfo,
  links?: CreatorToolData["profile"],
): StreamPlatformConfig {
  if (info) {
    return resolveStreamPlatform({
      primaryPlatform: info.id,
      kickUsername: links?.creatorLinks?.kickUsername,
      twitchUsername: links?.creatorLinks?.twitchUsername,
    });
  }
  return resolveStreamPlatform(links?.creatorLinks ?? undefined);
}

export function toneClass(tone: StudioStrategyTone) {
  return `tone-${tone}`;
}
