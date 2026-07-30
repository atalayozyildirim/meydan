import type { StreamPlatformId } from "../studio/studioPlatform";

export type StreamEventPlatform = StreamPlatformId;

export function normalizeStreamPlatform(value?: string): StreamEventPlatform {
  const raw = (value ?? "").toLowerCase().trim();
  if (raw === "twitch") return "twitch";
  if (raw === "youtube") return "youtube";
  if (raw === "kick") return "kick";
  return "kick";
}

/** Eski kayıtlar (platform yok) yalnızca Kick seçiliyken sayılır. */
export function filterEventsForPlatform<T extends { platform?: string }>(
  events: T[],
  platformId: StreamPlatformId,
): T[] {
  return events.filter((event) => {
    const tagged = event.platform ? normalizeStreamPlatform(event.platform) : null;
    if (!tagged) return platformId === "kick";
    return tagged === platformId;
  });
}

export function platformEventMongoFilter(
  creatorId: string,
  platformId: StreamPlatformId,
  since: Date,
) {
  if (platformId === "kick") {
    return {
      creatorId,
      createdAt: { $gte: since },
      $or: [{ platform: "kick" }, { platform: { $exists: false } }, { platform: null }],
    };
  }
  return {
    creatorId,
    createdAt: { $gte: since },
    platform: platformId,
  };
}
