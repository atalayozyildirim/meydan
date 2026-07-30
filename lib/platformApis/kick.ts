export type KickApiStatus = {
  botReady: boolean;
  apiReady: boolean;
};

export type KickLiveSnapshot = {
  isLive: boolean;
  viewerCount: number;
  broadcasterId?: string;
  displayName?: string;
  profileImageUrl?: string;
  bannerImageUrl?: string;
  title?: string;
  channelDescription?: string;
  categoryName?: string;
  categoryId?: string;
  categoryImageUrl?: string;
  categoryTags?: string[];
  streamLanguage?: string;
  streamThumbnailUrl?: string;
  isMature?: boolean;
  followersTotal?: number;
  followers?: KickFollowerSnapshot[];
  subscribersTotal?: number;
  canceledSubscribersTotal?: number;
  emotes?: Array<{
    id: string;
    name: string;
    imageUrl: string;
  }>;
  channelDetails?: KickChannelDetailSnapshot[];
  rewards?: KickChannelRewardSnapshot[];
  rewardRedemptions?: KickChannelRewardRedemptionSnapshot[];
  livestreamStats?: {
    currentLivestreams?: number;
    currentViewers?: number;
  };
  recentBroadcasts?: KickBroadcastSnapshot[];
};

export type KickFollowerSnapshot = {
  id?: string;
  username: string;
  displayName?: string;
  profileImageUrl?: string;
  followedAt?: string;
  channelSlug?: string;
  verified?: boolean;
};

export type KickChannelDetailSnapshot = {
  id: string;
  label: string;
  value: string;
  imageUrl?: string;
};

export type KickChannelRewardSnapshot = {
  id: string;
  title: string;
  cost: number;
  description?: string;
  backgroundColor?: string;
  enabled?: boolean;
  paused?: boolean;
  userInputRequired?: boolean;
};

export type KickChannelRewardRedemptionSnapshot = {
  id: string;
  rewardId?: string;
  rewardTitle?: string;
  username?: string;
  userInput?: string;
  status?: string;
  redeemedAt?: string;
};

export type KickBroadcastSnapshot = {
  id: string;
  title?: string;
  startedAt?: string;
  durationMs?: number;
  viewerCount?: number;
  views?: number;
  categoryName?: string;
  categoryId?: string;
  categoryImageUrl?: string;
  categoryTags?: string[];
  thumbnailUrl?: string;
};

type KickTokenResponse = {
  access_token?: string;
  expires_in?: number;
  token_type?: string;
};

type KickUserResponse = {
  data?:
    | Array<{
        user_id?: number | string;
        name?: string;
        username?: string;
        profile_picture?: string;
        profile_pic?: string;
        profilepic?: string;
        profilePicture?: string;
        avatar?: string;
        followers_count?: number | string;
        follower_count?: number | string;
        followersCount?: number | string;
        followers?: number | string;
      }>
    | {
        user_id?: number | string;
        name?: string;
        username?: string;
        profile_picture?: string;
        profile_pic?: string;
        profilepic?: string;
        profilePicture?: string;
        avatar?: string;
        followers_count?: number | string;
        follower_count?: number | string;
        followersCount?: number | string;
        followers?: number | string;
      };
};

type KickChannelResponse = {
  data?: KickChannelRecord[] | KickChannelRecord;
};

type KickCategoriesResponse = {
  data?: KickCategoryRecord[] | KickCategoryRecord;
};

type KickRewardsResponse = {
  data?: KickRewardRecord[] | KickRewardRecord;
};

type KickRewardRedemptionsResponse = {
  data?: KickRewardRedemptionRecord[] | KickRewardRedemptionRecord;
};

type KickLivestreamStatsResponse = {
  data?: {
    current_livestreams?: number | string;
    current_viewers?: number | string;
    livestreams?: number | string;
    viewers?: number | string;
  };
};

type KickRewardRecord = {
  id?: string;
  title?: string;
  cost?: number | string;
  description?: string;
  background_color?: string;
  is_enabled?: boolean;
  is_paused?: boolean;
  is_user_input_required?: boolean;
};

type KickRewardRedemptionRecord = {
  id?: string;
  reward_id?: string;
  reward?: KickRewardRecord;
  user?: { username?: string; name?: string };
  username?: string;
  user_input?: string;
  status?: string;
  redeemed_at?: string;
  created_at?: string;
};

type KickEmoteRecord = {
  id?: string | number;
  name?: string;
  code?: string;
  image?: string;
  image_url?: string;
  url?: string;
  src?: string;
  type?: string;
  emote_type?: string;
  source?: string;
  channel_id?: string | number;
  owner_id?: string | number;
  is_global?: boolean;
  global?: boolean;
  isGlobal?: boolean;
  subscribers_only?: boolean;
};

type KickEmoteGroupRecord = {
  id?: string | number;
  name?: string;
  slug?: string;
  type?: string;
  emotes?: KickEmoteRecord[];
};

type KickCategoryRecord = {
  id?: number | string;
  name?: string;
  tags?: string[];
  thumbnail?: string;
  banner?: string;
  banner_image?: string;
  bannerImage?: string;
};

type KickChannelRecord = {
  id?: number | string;
  user_id?: number | string;
  broadcaster_user_id?: number | string;
  stream_title?: string;
  followers_count?: number;
  follower_count?: number;
  followersCount?: number;
  followers?: number;
  followerCount?: number | string;
  followers_total?: number | string;
  followersTotal?: number | string;
  followers_count_total?: number | string;
  count_followers?: number | string;
  active_subscribers_count?: number;
  canceled_subscribers_count?: number;
  subscribers_count?: number;
  subscriber_count?: number;
  subscribersCount?: number;
  subscription_count?: number;
  subscriberCount?: number;
  slug?: string;
  channel_description?: string;
  username?: string;
  name?: string;
  user?: {
    username?: string;
    name?: string;
    profile_picture?: string;
    profile_pic?: string;
    profilepic?: string;
    profilePicture?: string;
    avatar?: string;
    followers_count?: number | string;
    follower_count?: number | string;
    followersCount?: number | string;
    followers?: number | string;
  } | null;
  broadcaster?: {
    username?: string;
    name?: string;
    profile_picture?: string;
    profile_pic?: string;
    profilepic?: string;
    profilePicture?: string;
    avatar?: string;
    followers_count?: number | string;
    follower_count?: number | string;
    followersCount?: number | string;
    followers?: number | string;
  } | null;
  profile_picture?: string;
  profile_pic?: string;
  profilepic?: string;
  profilePicture?: string;
  avatar?: string;
  banner_picture?: string;
  bannerPicture?: string;
  banner?: string;
  emotes?: KickEmoteRecord[] | Record<string, KickEmoteRecord>;
  channel_emotes?: KickEmoteRecord[] | Record<string, KickEmoteRecord>;
  subscriber_emotes?: KickEmoteRecord[] | Record<string, KickEmoteRecord>;
  emojis?: KickEmoteRecord[] | Record<string, KickEmoteRecord>;
  category?: KickCategoryRecord | null;
  recent_livestream?: KickLivestreamRecord | null;
  current_livestream?: KickLivestreamRecord | null;
  previous_livestreams?: KickLivestreamRecord[];
  stream?: KickLivestreamRecord | null;
  livestream?: KickLivestreamRecord | null;
};

type KickLivestreamRecord = {
  id?: string | number;
  slug?: string;
  channel_id?: string | number;
  created_at?: string;
  start_time?: string;
  session_title?: string;
  title?: string;
  is_live?: boolean;
  is_mature?: boolean;
  language?: string;
  custom_tags?: string[];
  key?: string;
  url?: string;
  duration?: number | string;
  viewer_count?: number | string | null;
  viewers?: number | string | null;
  views?: number | string | null;
  peak_viewers?: number | string | null;
  average_viewers?: number | string | null;
  thumbnail?:
    | string
    | {
        url?: string;
        src?: string;
      }
    | null;
  category?: KickCategoryRecord | null;
  categories?: KickCategoryRecord[];
};

let cachedAppToken: { token: string; expiresAt: number } | null = null;

function kickClientCredentials() {
  const clientId = process.env.KICK_CLIENT_ID?.trim();
  const clientSecret = process.env.KICK_CLIENT_SECRET?.trim();
  const legacyApiKey = process.env.KICK_API_KEY?.trim();
  return {
    hasOAuthPair: Boolean(clientId && clientSecret),
    hasLegacyKey: Boolean(legacyApiKey),
  };
}

async function getKickAppAccessToken() {
  const clientId = process.env.KICK_CLIENT_ID?.trim();
  const clientSecret = process.env.KICK_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return "";
  if (cachedAppToken && cachedAppToken.expiresAt > Date.now() + 60_000) {
    return cachedAppToken.token;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });
  const response = await fetchWithTimeout(
    "https://id.kick.com/oauth/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    },
    3500,
  ).catch(() => null);
  if (!response?.ok) return "";

  const payload = (await response.json().catch(() => null)) as KickTokenResponse | null;
  const token = payload?.access_token?.trim();
  if (!token) return "";

  cachedAppToken = {
    token,
    expiresAt:
      Date.now() + Math.max(60, Number(payload?.expires_in ?? 3600) - 60) * 1000,
  };
  return token;
}

export function kickApiStatus(): KickApiStatus {
  const botSecret = process.env.KICK_CHAT_BOT_SECRET?.trim();
  const { hasOAuthPair, hasLegacyKey } = kickClientCredentials();
  return {
    botReady: Boolean(botSecret),
    apiReady: hasOAuthPair || hasLegacyKey,
  };
}

function cleanUrl(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function cleanText(value: unknown, maxLength = 160) {
  if (typeof value === "number" && Number.isFinite(value))
    return String(value).slice(0, maxLength);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function firstText(...values: unknown[]) {
  for (const value of values) {
    if (typeof value !== "string") continue;
    const text = value.trim();
    if (text) return text;
  }
  return "";
}

function firstDefined(...values: unknown[]) {
  return values.find((value) => value !== undefined && value !== null && value !== "");
}

function thumbnailUrl(value: KickLivestreamRecord["thumbnail"] | unknown) {
  if (typeof value === "string") return cleanUrl(value);
  if (!value || typeof value !== "object") return "";
  const record = value as { url?: unknown; src?: unknown };
  return cleanUrl(record.url) || cleanUrl(record.src);
}

function categoryImageUrl(category?: KickCategoryRecord | null) {
  if (!category) return "";
  return (
    cleanUrl(category.thumbnail) ||
    cleanUrl(category.banner) ||
    cleanUrl(category.banner_image) ||
    cleanUrl(category.bannerImage)
  );
}

function categoryId(category?: KickCategoryRecord | null) {
  const id = cleanText(category?.id, 80);
  return id && id !== "0" ? id : "";
}

function categoryTags(...sources: Array<KickCategoryRecord | null | undefined>) {
  const tags = sources.flatMap((source) =>
    Array.isArray(source?.tags) ? source.tags : [],
  );
  return Array.from(
    new Set(tags.map((tag) => cleanText(tag, 60)).filter(Boolean)),
  ).slice(0, 10);
}

function normalizeCount(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : undefined;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeKickChannelRecords(
  payload: KickChannelResponse | KickChannelRecord | null,
): KickChannelRecord[] {
  if (!payload) return [];
  const data = (payload as KickChannelResponse).data;
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") return [data];
  return [payload as KickChannelRecord];
}

function firstKickFollowerCount(channel?: KickChannelRecord | null) {
  if (!channel) return undefined;
  return normalizeCount(
    firstDefined(
      channel.followers_count,
      channel.follower_count,
      channel.followersCount,
      channel.followerCount,
      channel.followers_total,
      channel.followersTotal,
      channel.followers_count_total,
      channel.count_followers,
      channel.followers,
      channel.user?.followers_count,
      channel.user?.follower_count,
      channel.user?.followersCount,
      channel.user?.followers,
      channel.broadcaster?.followers_count,
      channel.broadcaster?.follower_count,
      channel.broadcaster?.followersCount,
      channel.broadcaster?.followers,
    ),
  );
}

function normalizeDurationMs(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return undefined;
  return number > 100_000 ? Math.round(number) : Math.round(number * 1000);
}

function normalizeKickEmotes(
  source: KickChannelRecord["emotes"],
  options: { channelOnly?: boolean } = {},
) {
  const list = Array.isArray(source)
    ? source
    : source && typeof source === "object"
      ? Object.values(source)
      : [];
  const normalized = list
    .map((item) => ({
      id: String(item.id ?? item.name ?? item.code ?? ""),
      name: item.name ?? item.code ?? "",
      imageUrl:
        item.image_url ??
        item.image ??
        item.url ??
        item.src ??
        (item.id ? `https://files.kick.com/emotes/${item.id}/fullsize` : ""),
      isGlobal: isGlobalKickEmote(item),
    }))
    .filter((item) => item.id && item.name && item.imageUrl);
  const channelEmotes = normalized.filter((item) => !item.isGlobal);
  const selected =
    options.channelOnly && channelEmotes.length ? channelEmotes : normalized;
  return selected
    .map(({ id, name, imageUrl }) => ({ id, name, imageUrl }))
    .slice(0, 18);
}

function isGlobalKickEmote(item: KickEmoteRecord) {
  if (item.is_global || item.global || item.isGlobal) return true;
  const marker = [
    item.type,
    item.emote_type,
    item.source,
    item.channel_id ? "channel" : "",
    item.owner_id ? "channel" : "",
  ]
    .map((value) => cleanText(value, 80).toLowerCase())
    .filter(Boolean)
    .join(" ");
  return /\b(global|quick|default|platform)\b/.test(marker);
}

function normalizeKickFollowers(payload: unknown): KickFollowerSnapshot[] {
  const records = collectFollowerRecords(payload);
  const seen = new Set<string>();
  const followers: KickFollowerSnapshot[] = [];
  for (const record of records) {
    const user: Record<string, unknown> =
      asRecord(record.user) ??
      asRecord(record.follower) ??
      asRecord(record.viewer) ??
      asRecord(record.channel) ??
      {};
    const id = cleanText(
      firstDefined(
        record.user_id,
        record.id,
        record.follower_id,
        user.user_id,
        user.id,
      ),
      80,
    );
    const username = firstText(
      record.username,
      record.slug,
      record.name,
      user.username,
      user.slug,
      user.name,
    );
    const displayName = firstText(
      record.display_name,
      record.displayName,
      record.name,
      user.display_name,
      user.displayName,
      user.name,
      username,
    );
    const key = (id || username).toLowerCase();
    if (!key || !username || seen.has(key)) continue;
    seen.add(key);
    followers.push({
      id: id || undefined,
      username,
      displayName: displayName && displayName !== username ? displayName : undefined,
      profileImageUrl:
        cleanUrl(record.profile_picture) ||
        cleanUrl(record.profile_pic) ||
        cleanUrl(record.profilepic) ||
        cleanUrl(record.profilePicture) ||
        cleanUrl(record.avatar) ||
        cleanUrl(user.profile_picture) ||
        cleanUrl(user.profile_pic) ||
        cleanUrl(user.profilepic) ||
        cleanUrl(user.profilePicture) ||
        cleanUrl(user.avatar) ||
        undefined,
      followedAt:
        cleanText(
          firstDefined(record.followed_at, record.created_at, record.createdAt),
          80,
        ) || undefined,
      channelSlug:
        firstText(record.channel_slug, record.channelSlug, user.channel_slug, user.slug) ||
        undefined,
      verified:
        typeof record.is_verified === "boolean"
          ? record.is_verified
          : typeof user.is_verified === "boolean"
            ? user.is_verified
            : undefined,
    });
    if (followers.length >= 250) break;
  }
  return followers;
}

function collectFollowerRecords(payload: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) return payload.flatMap(collectFollowerRecords);
  const record = asRecord(payload);
  if (!record) return [];
  const candidates = [
    record.data,
    record.followers,
    record.items,
    record.result,
    asRecord(record.data)?.followers,
    asRecord(record.data)?.data,
    asRecord(record.data)?.items,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.flatMap(collectFollowerRecords);
    }
  }
  if (
    record.username ||
    record.user_id ||
    record.follower_id ||
    record.follower ||
    record.user
  ) {
    return [record];
  }
  return [];
}

const KICK_DETAIL_SECRET_RE =
  /(^|[._-])(access|auth|bearer|cookie|csrf|key|m3u8|password|playback|refresh|secret|signature|source|streamkey|stream_key|token|url)([._-]|$)/i;
const KICK_DETAIL_IMAGE_RE =
  /(avatar|banner|image|offline_banner|pic|picture|profile|thumbnail)/i;

function normalizeKickChannelDetails(
  channel: KickChannelRecord | null | undefined,
  kind: "official" | "internal",
): KickChannelDetailSnapshot[] {
  if (!channel) return [];
  const details: KickChannelDetailSnapshot[] = [
    {
      id: "api_source",
      label: "API source",
      value: kind === "internal" ? "kick.com/api/v2/channels/{slug}" : "api.kick.com/public/v1/channels",
    },
  ];
  const seen = new Set(details.map((item) => item.id));

  function add(path: string, value: unknown) {
    if (!path || KICK_DETAIL_SECRET_RE.test(path)) return;
    if (value === undefined || value === null || value === "") return;
    if (typeof value === "object") return;
    const raw =
      typeof value === "boolean"
        ? value
          ? "Yes"
          : "No"
        : typeof value === "number"
          ? Number.isFinite(value)
            ? String(value)
            : ""
          : cleanText(String(value), 500);
    if (!raw) return;
    const id = path.replace(/\[(\d+)\]/g, ".$1");
    if (seen.has(id)) return;
    seen.add(id);
    const imageUrl = KICK_DETAIL_IMAGE_RE.test(path) ? cleanUrl(raw) : "";
    details.push({
      id,
      label: humanizeKickDetailLabel(path),
      value: raw,
      imageUrl: imageUrl || undefined,
    });
  }

  function walk(value: unknown, path = "") {
    if (details.length >= 160 || !path && !value) return;
    if (KICK_DETAIL_SECRET_RE.test(path)) return;
    if (Array.isArray(value)) {
      if (!value.length) return;
      if (value.every((item) => item === null || typeof item !== "object")) {
        add(path, value.map((item) => String(item)).join(", "));
        return;
      }
      value.slice(0, 8).forEach((item, index) => walk(item, `${path}[${index + 1}]`));
      return;
    }
    const record = asRecord(value);
    if (!record) {
      add(path, value);
      return;
    }
    for (const [key, child] of Object.entries(record)) {
      const nextPath = path ? `${path}.${key}` : key;
      walk(child, nextPath);
      if (details.length >= 160) break;
    }
  }

  walk(channel);
  return details;
}

function humanizeKickDetailLabel(path: string) {
  return path
    .replace(/\[(\d+)\]/g, " $1")
    .split(".")
    .map((part) =>
      part
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase()),
    )
    .join(" / ");
}

function normalizeKickRewards(
  payload: KickRewardsResponse | KickRewardRecord | null,
): KickChannelRewardSnapshot[] {
  const data = (payload as KickRewardsResponse | null)?.data;
  const records = Array.isArray(data)
    ? data
    : data && typeof data === "object"
      ? [data]
      : payload && typeof payload === "object"
        ? [payload as KickRewardRecord]
        : [];
  return records
    .map((item) => ({
      id: cleanText(item.id, 80),
      title: cleanText(item.title, 80),
      cost: normalizeCount(item.cost) ?? 0,
      description: cleanText(item.description, 200) || undefined,
      backgroundColor: cleanText(item.background_color, 16) || undefined,
      enabled:
        typeof item.is_enabled === "boolean" ? item.is_enabled : undefined,
      paused: typeof item.is_paused === "boolean" ? item.is_paused : undefined,
      userInputRequired:
        typeof item.is_user_input_required === "boolean"
          ? item.is_user_input_required
          : undefined,
    }))
    .filter((item) => item.id && item.title)
    .slice(0, 15);
}

function normalizeKickRewardRedemptions(
  payload: KickRewardRedemptionsResponse | KickRewardRedemptionRecord | null,
): KickChannelRewardRedemptionSnapshot[] {
  const data = (payload as KickRewardRedemptionsResponse | null)?.data;
  const records = Array.isArray(data)
    ? data
    : data && typeof data === "object"
      ? [data]
      : payload && typeof payload === "object"
        ? [payload as KickRewardRedemptionRecord]
        : [];
  return records
    .map((item) => ({
      id: cleanText(item.id, 80),
      rewardId: cleanText(item.reward_id ?? item.reward?.id, 80) || undefined,
      rewardTitle: cleanText(item.reward?.title, 80) || undefined,
      username: firstText(item.username, item.user?.username, item.user?.name) || undefined,
      userInput: cleanText(item.user_input, 180) || undefined,
      status: cleanText(item.status, 40) || undefined,
      redeemedAt: cleanText(item.redeemed_at ?? item.created_at, 80) || undefined,
    }))
    .filter((item) => item.id)
    .slice(0, 25);
}

function normalizeKickBroadcasts(
  source: Array<KickLivestreamRecord | null | undefined>,
): KickBroadcastSnapshot[] {
  const seen = new Set<string>();
  const broadcasts: KickBroadcastSnapshot[] = [];
  for (const item of source) {
    if (!item) continue;
    const startedAt = cleanText(item.start_time ?? item.created_at, 80);
    const id = cleanText(item.id, 80) || cleanText(item.slug, 120) || startedAt;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const category = item.categories?.[0] ?? item.category;
    const viewerCount = normalizeCount(
      firstDefined(
        item.viewer_count,
        item.viewers,
        item.peak_viewers,
        item.average_viewers,
      ),
    );
    broadcasts.push({
      id,
      title: cleanText(item.session_title ?? item.title, 180) || undefined,
      startedAt: startedAt || undefined,
      durationMs: normalizeDurationMs(item.duration),
      viewerCount,
      views: normalizeCount(item.views),
      categoryName: cleanText(category?.name, 120) || undefined,
      categoryId: categoryId(category) || undefined,
      categoryImageUrl: categoryImageUrl(category) || undefined,
      categoryTags: categoryTags(category),
      thumbnailUrl: thumbnailUrl(item.thumbnail) || undefined,
    });
    if (broadcasts.length >= 12) break;
  }
  return broadcasts;
}

function fetchWithTimeout(url: string | URL, init: RequestInit, timeoutMs = 3500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timeout);
  });
}

function waitFor<T>(promise: Promise<T>, timeoutMs: number): Promise<T | null> {
  return Promise.race([
    promise.then((value) => value).catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

async function fetchKickUserFallback(accessToken: string) {
  if (!accessToken) return null;
  const response = await fetchWithTimeout(
    "https://api.kick.com/public/v1/users",
    {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    },
    3500,
  ).catch(() => null);
  if (!response?.ok) return null;
  const payload = (await response.json().catch(() => null)) as KickUserResponse | null;
  const rawData = payload?.data;
  const user = Array.isArray(rawData) ? rawData[0] : rawData;
  if (!user) return null;
  return {
    displayName: firstText(user.username, user.name),
    profileImageUrl:
      cleanUrl(user.profile_picture) ||
      cleanUrl(user.profile_pic) ||
      cleanUrl(user.profilepic) ||
      cleanUrl(user.profilePicture) ||
      cleanUrl(user.avatar) ||
      undefined,
  };
}

function kickBrowserHeaders(cleanSlug?: string): Record<string, string> {
  return {
    Accept: "application/json",
    "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Meydan-Studio/1.0",
    Referer: cleanSlug
      ? `https://kick.com/${encodeURIComponent(cleanSlug)}`
      : "https://kick.com",
  };
}

async function fetchKickChannelEmotes(slug: string) {
  const cleanSlug = slug.replace(/^@+/, "").trim().slice(0, 25);
  if (!cleanSlug) return [];
  const response = await fetchWithTimeout(
    `https://kick.com/emotes/${encodeURIComponent(cleanSlug)}`,
    {
      headers: kickBrowserHeaders(cleanSlug),
      cache: "no-store",
    },
    1800,
  ).catch(() => null);
  if (!response?.ok) return [];
  const payload = (await response.json().catch(() => null)) as
    | KickEmoteGroupRecord[]
    | null;
  if (!Array.isArray(payload)) return [];
  const channelGroups = payload.filter((group) => {
    const marker = firstText(group.name, group.slug, group.type).toLowerCase();
    return !/\b(global|quick|default|platform)\b/.test(marker);
  });
  return normalizeKickEmotes(
    (channelGroups.length ? channelGroups : payload).flatMap((group) =>
      Array.isArray(group.emotes) ? group.emotes : [],
    ),
    { channelOnly: true },
  );
}

async function fetchKickChannelFollowers(input: {
  slug: string;
  channelId?: unknown;
  accessToken?: string;
}) {
  const cleanSlug = input.slug.replace(/^@+/, "").trim().slice(0, 25);
  const channelId = cleanText(input.channelId, 80);
  if (!cleanSlug && !channelId) return [];

  const officialUrls: URL[] = [];
  if (input.accessToken && cleanSlug) {
    const url = new URL(
      `https://api.kick.com/public/v1/channels/${encodeURIComponent(cleanSlug)}/followers`,
    );
    url.searchParams.set("limit", "100");
    officialUrls.push(url);
  }

  const internalUrls: URL[] = [];
  for (const channel of [cleanSlug, channelId].filter(Boolean)) {
    for (const version of ["v2", "v1"]) {
      const url = new URL(
        `https://kick.com/api/${version}/channels/${encodeURIComponent(channel)}/followers`,
      );
      url.searchParams.set("limit", "100");
      internalUrls.push(url);
    }
  }

  const candidates = [
    ...officialUrls.map((url) => ({
      url,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${input.accessToken}`,
        "User-Agent": "Meydan-Studio/1.0",
      },
      timeoutMs: 2600,
    })),
    ...internalUrls.map((url) => ({
      url,
      headers: kickBrowserHeaders(cleanSlug),
      timeoutMs: 1800,
    })),
  ];

  for (const candidate of candidates) {
    const response = await fetchWithTimeout(
      candidate.url,
      {
        headers: candidate.headers,
        cache: "no-store",
      },
      candidate.timeoutMs,
    ).catch(() => null);
    if (!response?.ok) continue;
    const payload = await response.json().catch(() => null);
    const followers = normalizeKickFollowers(payload);
    if (followers.length) return followers;
  }

  return [];
}

async function fetchKickRewards(accessToken?: string) {
  if (!accessToken) return [];
  const response = await fetchWithTimeout(
    "https://api.kick.com/public/v1/channels/rewards",
    {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "Meydan-Studio/1.0",
      },
      cache: "no-store",
    },
    3200,
  ).catch(() => null);
  if (!response?.ok) return [];
  const payload = (await response.json().catch(() => null)) as
    | KickRewardsResponse
    | null;
  return normalizeKickRewards(payload);
}

async function fetchKickRewardRedemptions(accessToken?: string) {
  if (!accessToken) return [];
  const response = await fetchWithTimeout(
    "https://api.kick.com/public/v1/channels/rewards/redemptions",
    {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "Meydan-Studio/1.0",
      },
      cache: "no-store",
    },
    3200,
  ).catch(() => null);
  if (!response?.ok) return [];
  const payload = (await response.json().catch(() => null)) as
    | KickRewardRedemptionsResponse
    | null;
  return normalizeKickRewardRedemptions(payload);
}

async function fetchKickLivestreamStats(accessToken?: string) {
  const token = accessToken || (await getKickAppAccessToken());
  if (!token) return undefined;
  const response = await fetchWithTimeout(
    "https://api.kick.com/public/v1/livestreams/stats",
    {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "Meydan-Studio/1.0",
      },
      cache: "no-store",
    },
    2600,
  ).catch(() => null);
  if (!response?.ok) return undefined;
  const payload = (await response.json().catch(() => null)) as
    | KickLivestreamStatsResponse
    | null;
  const data = payload?.data;
  if (!data) return undefined;
  return {
    currentLivestreams: normalizeCount(
      firstDefined(data.current_livestreams, data.livestreams),
    ),
    currentViewers: normalizeCount(
      firstDefined(data.current_viewers, data.viewers),
    ),
  };
}

async function fetchKickCategoryDetails(input: {
  id?: unknown;
  name?: unknown;
  accessToken?: string;
}) {
  const token = input.accessToken || (await getKickAppAccessToken());
  if (!token) return null;

  const id = cleanText(input.id, 40);
  const name = cleanText(input.name, 120);
  const urls: URL[] = [];
  if (id) {
    const byId = new URL("https://api.kick.com/public/v2/categories");
    byId.searchParams.append("id", id);
    byId.searchParams.set("limit", "1");
    urls.push(byId);
  }
  if (name.length >= 3) {
    const byName = new URL("https://api.kick.com/public/v2/categories");
    byName.searchParams.append("name", name);
    byName.searchParams.set("limit", "10");
    urls.push(byName);

    const legacySearch = new URL("https://api.kick.com/public/v1/categories");
    legacySearch.searchParams.set("q", name);
    legacySearch.searchParams.set("page", "1");
    urls.push(legacySearch);
  }

  for (const url of urls) {
    const response = await fetchWithTimeout(
      url.toString(),
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          "User-Agent": "Meydan-Studio/1.0",
        },
        cache: "no-store",
      },
      3500,
    ).catch(() => null);
    if (!response?.ok) continue;
    const payload = (await response
      .json()
      .catch(() => null)) as KickCategoriesResponse | null;
    const rawData = payload?.data;
    const records = Array.isArray(rawData) ? rawData : rawData ? [rawData] : [];
    if (!records.length) continue;
    const exact = name
      ? records.find(
          (item) => cleanText(item.name, 120).toLowerCase() === name.toLowerCase(),
        )
      : null;
    return exact ?? records[0] ?? null;
  }

  return null;
}

export async function fetchKickLiveSnapshot(
  slug: string,
  userAccessToken?: string,
  broadcasterUserId?: string,
): Promise<KickLiveSnapshot | null> {
  const cleanSlug = slug.replace(/^@+/, "").trim().slice(0, 25);
  const cleanBroadcasterUserId = cleanText(broadcasterUserId, 80);
  if (!cleanSlug && !cleanBroadcasterUserId) return null;

  try {
    const token = userAccessToken || (await getKickAppAccessToken());
    const officialUrls: string[] = [];
    if (token && cleanBroadcasterUserId) {
      const url = new URL("https://api.kick.com/public/v1/channels");
      url.searchParams.append("broadcaster_user_id", cleanBroadcasterUserId);
      officialUrls.push(url.toString());
    }
    if (token && cleanSlug) {
      const url = new URL("https://api.kick.com/public/v1/channels");
      url.searchParams.append("slug", cleanSlug);
      officialUrls.push(url.toString());
    }
    const internalUrls = cleanSlug
      ? [
          `https://kick.com/api/v2/channels/${encodeURIComponent(cleanSlug)}`,
          `https://kick.com/api/v1/channels/${encodeURIComponent(cleanSlug)}`,
        ]
      : [];
    const officialCandidates: Array<{
      kind: "official" | "internal";
      item: string;
      headers: Record<string, string>;
    }> = officialUrls.map((item) => ({
      kind: "official" as const,
      item,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "Meydan-Studio/1.0",
      },
    }));
    const internalCandidates: Array<{
      kind: "official" | "internal";
      item: string;
      headers: Record<string, string>;
    }> = internalUrls.map((item) => ({
      kind: "internal" as const,
      item,
      headers: kickBrowserHeaders(cleanSlug),
    }));
    const fetchCandidate = async ({
      kind,
      item,
      headers,
    }: (typeof officialCandidates)[number]) => {
      const response = await fetchWithTimeout(
        item,
        {
          headers,
          cache: "no-store",
        },
        kind === "official" ? 2600 : 1600,
      ).catch(() => null);
      if (!response?.ok) return null;
      const payload = (await response.json().catch(() => null)) as
        | KickChannelResponse
        | KickChannelRecord
        | null;
      return { kind, payload };
    };
    const internalPayloadsPromise = Promise.all(internalCandidates.map(fetchCandidate));
    const userFallbackPromise = token
      ? fetchKickUserFallback(token).catch(() => null)
      : Promise.resolve(null);
    const rewardsPromise = userAccessToken
      ? fetchKickRewards(userAccessToken).catch(() => [])
      : Promise.resolve([]);
    const rewardRedemptionsPromise = userAccessToken
      ? fetchKickRewardRedemptions(userAccessToken).catch(() => [])
      : Promise.resolve([]);
    const livestreamStatsPromise = fetchKickLivestreamStats(token).catch(
      () => undefined,
    );
    const officialPayloads = await Promise.all(officialCandidates.map(fetchCandidate));
    const hasOfficialChannel = officialPayloads.some(
      (result) => normalizeKickChannelRecords(result?.payload ?? null).length > 0,
    );
    const internalPayloads = hasOfficialChannel
      ? ((await waitFor(internalPayloadsPromise, 650)) ?? [])
      : await internalPayloadsPromise;
    const payloads = [...officialPayloads, ...internalPayloads];
    const channels: Array<{
      channel: KickChannelRecord;
      kind: "official" | "internal";
    }> = payloads
      .flatMap((result) => {
        if (!result) return [];
        const records = normalizeKickChannelRecords(result.payload);
        return records.map((channel) => ({ channel, kind: result.kind }));
      })
      .filter(Boolean);
    const scoreChannel = (item: (typeof channels)[number]) =>
      Number(item.kind === "official") * 100 +
      Number(
        normalizeCount(
          firstDefined(
            item.channel.active_subscribers_count,
            item.channel.subscribers_count,
            item.channel.subscriber_count,
            item.channel.subscribersCount,
            item.channel.subscription_count,
            item.channel.subscriberCount,
          ),
        ) !== undefined,
      ) *
        20 +
      Number(
        Boolean(item.channel.category?.name || item.channel.stream?.category?.name),
      ) *
        12 +
      Number(firstKickFollowerCount(item.channel) !== undefined) * 8 +
      Number(Boolean(item.channel.stream ?? item.channel.livestream)) * 5 +
      Number(Boolean(item.channel.previous_livestreams?.length)) * 3 +
      Number(
        Boolean(
          item.channel.emotes ??
          item.channel.channel_emotes ??
          item.channel.subscriber_emotes,
        ),
      ) *
        2 +
      Number(Boolean(item.channel.user ?? item.channel.broadcaster));
    const selected = channels.sort(
      (first, second) => scoreChannel(second) - scoreChannel(first),
    )[0];
    const userFallback = await waitFor(userFallbackPromise, selected ? 350 : 1200);
    if (!selected) {
      return userFallback
        ? {
            isLive: false,
            viewerCount: 0,
            displayName: userFallback.displayName || cleanSlug,
            profileImageUrl: userFallback.profileImageUrl,
          }
        : null;
    }
    const detailItem =
      channels
        .filter((item) => item.kind === "internal")
        .sort((first, second) => scoreChannel(second) - scoreChannel(first))[0] ??
      selected;
    const channel = selected.channel;
    const detailChannel = detailItem.channel;
    const channelDetails = normalizeKickChannelDetails(
      detailChannel,
      detailItem.kind,
    );
    const stream =
      channel.stream ??
      channel.livestream ??
      detailChannel.stream ??
      detailChannel.livestream ??
      null;
    const streamCategory = stream?.category ?? stream?.categories?.[0] ?? null;
    const channelCategory = channel.category ?? detailChannel.category ?? null;
    const rawCategoryId = categoryId(streamCategory) || categoryId(channelCategory);
    const rawCategoryName = firstText(streamCategory?.name, channelCategory?.name);
    const needsCategoryDetails =
      Boolean(rawCategoryId || rawCategoryName.length >= 3) &&
      (!categoryImageUrl(streamCategory) ||
        !categoryImageUrl(channelCategory) ||
        !categoryTags(streamCategory, channelCategory).length);
    const categoryDetails = needsCategoryDetails
      ? await waitFor(
          fetchKickCategoryDetails({
            id: rawCategoryId,
            name: rawCategoryName,
            accessToken: token,
          }),
          700,
        )
      : null;
    const liveCategoryName =
      firstText(streamCategory?.name, channelCategory?.name, categoryDetails?.name) ||
      undefined;
    const liveCategoryId =
      categoryId(streamCategory) ||
      categoryId(channelCategory) ||
      categoryId(categoryDetails) ||
      undefined;
    const liveCategoryImageUrl =
      categoryImageUrl(streamCategory) ||
      categoryImageUrl(channelCategory) ||
      categoryImageUrl(categoryDetails) ||
      undefined;
    const streamTags = Array.isArray(stream?.custom_tags)
      ? stream.custom_tags.map((tag) => cleanText(tag, 60)).filter(Boolean)
      : [];
    const liveCategoryTags = Array.from(
      new Set([
        ...streamTags,
        ...categoryTags(streamCategory, channelCategory, categoryDetails),
      ]),
    ).slice(0, 12);
    const recentBroadcasts = normalizeKickBroadcasts([
      stream,
      channel.current_livestream,
      channel.recent_livestream,
      detailChannel.current_livestream,
      detailChannel.recent_livestream,
      ...(channel.previous_livestreams ?? []),
      ...(detailChannel.previous_livestreams ?? []),
    ]);
    const emotesFromChannel = normalizeKickEmotes(
      detailChannel.channel_emotes ??
        channel.channel_emotes ??
        detailChannel.emotes ??
        channel.emotes ??
        detailChannel.subscriber_emotes ??
        channel.subscriber_emotes ??
        detailChannel.emojis ??
        channel.emojis,
      { channelOnly: true },
    );
    const emotes = emotesFromChannel.length
      ? emotesFromChannel
      : ((await waitFor(fetchKickChannelEmotes(cleanSlug), 650)) ?? []);
    const followersPromise = fetchKickChannelFollowers({
      slug: cleanSlug,
      channelId: firstDefined(
        detailChannel.id,
        detailChannel.user_id,
        detailChannel.broadcaster_user_id,
        channel.id,
        channel.user_id,
        channel.broadcaster_user_id,
      ),
      accessToken: userAccessToken || token,
    }).catch(() => []);
    const [rewards, rewardRedemptions, livestreamStats, followers] = await Promise.all([
      waitFor(rewardsPromise, 900),
      waitFor(rewardRedemptionsPromise, 900),
      waitFor(livestreamStatsPromise, 700),
      waitFor(followersPromise, 900),
    ]);
    const bannerImageUrl =
      cleanUrl(channel.banner_picture) ||
      cleanUrl(channel.bannerPicture) ||
      cleanUrl(channel.banner) ||
      cleanUrl(detailChannel.banner_picture) ||
      cleanUrl(detailChannel.bannerPicture) ||
      cleanUrl(detailChannel.banner) ||
      undefined;
    const profileImageUrl =
      cleanUrl(channel.user?.profile_picture) ||
      cleanUrl(channel.user?.profile_pic) ||
      cleanUrl(channel.user?.profilepic) ||
      cleanUrl(channel.user?.profilePicture) ||
      cleanUrl(channel.user?.avatar) ||
      cleanUrl(channel.broadcaster?.profile_picture) ||
      cleanUrl(channel.broadcaster?.profile_pic) ||
      cleanUrl(channel.broadcaster?.profilepic) ||
      cleanUrl(channel.broadcaster?.profilePicture) ||
      cleanUrl(channel.broadcaster?.avatar) ||
      cleanUrl(channel.profile_picture) ||
      cleanUrl(channel.profile_pic) ||
      cleanUrl(channel.profilepic) ||
      cleanUrl(channel.profilePicture) ||
      cleanUrl(channel.avatar) ||
      cleanUrl(detailChannel.user?.profile_picture) ||
      cleanUrl(detailChannel.user?.profile_pic) ||
      cleanUrl(detailChannel.user?.profilepic) ||
      cleanUrl(detailChannel.user?.profilePicture) ||
      cleanUrl(detailChannel.user?.avatar) ||
      cleanUrl(detailChannel.broadcaster?.profile_picture) ||
      cleanUrl(detailChannel.broadcaster?.profile_pic) ||
      cleanUrl(detailChannel.broadcaster?.profilepic) ||
      cleanUrl(detailChannel.broadcaster?.profilePicture) ||
      cleanUrl(detailChannel.broadcaster?.avatar) ||
      cleanUrl(detailChannel.profile_picture) ||
      cleanUrl(detailChannel.profile_pic) ||
      cleanUrl(detailChannel.profilepic) ||
      cleanUrl(detailChannel.profilePicture) ||
      cleanUrl(detailChannel.avatar) ||
      userFallback?.profileImageUrl ||
      undefined;
    const followersTotal = firstKickFollowerCount(channel) ?? firstKickFollowerCount(detailChannel);
    const subscribersTotal = normalizeCount(
      firstDefined(
        channel.active_subscribers_count,
        channel.subscribers_count,
        channel.subscriber_count,
        channel.subscribersCount,
        channel.subscription_count,
        channel.subscriberCount,
        detailChannel.active_subscribers_count,
        detailChannel.subscribers_count,
        detailChannel.subscriber_count,
        detailChannel.subscribersCount,
        detailChannel.subscription_count,
        detailChannel.subscriberCount,
      ),
    );
    const canceledSubscribersTotal = normalizeCount(
      firstDefined(
        channel.canceled_subscribers_count,
        detailChannel.canceled_subscribers_count,
      ),
    );
    const isLive =
      typeof stream?.is_live === "boolean"
        ? stream.is_live
        : Boolean(channel.livestream ?? detailChannel.livestream);

    return {
      isLive,
      viewerCount: normalizeCount(stream?.viewer_count) ?? 0,
      broadcasterId:
        cleanText(channel.broadcaster_user_id, 80) ||
        cleanText(channel.user_id, 80) ||
        cleanText(channel.id, 80) ||
        cleanText(detailChannel.broadcaster_user_id, 80) ||
        cleanText(detailChannel.user_id, 80) ||
        cleanText(detailChannel.id, 80) ||
        cleanBroadcasterUserId ||
        undefined,
      displayName:
        firstText(
          channel.user?.username,
          channel.user?.name,
          channel.broadcaster?.username,
          channel.broadcaster?.name,
          channel.username,
          channel.name,
          channel.slug,
          detailChannel.user?.username,
          detailChannel.user?.name,
          detailChannel.broadcaster?.username,
          detailChannel.broadcaster?.name,
          detailChannel.username,
          detailChannel.name,
          detailChannel.slug,
          userFallback?.displayName,
          cleanSlug,
        ) || undefined,
      profileImageUrl,
      bannerImageUrl,
      title:
        firstText(
          channel.stream_title,
          detailChannel.stream_title,
          stream?.session_title,
          stream?.title,
        ) || undefined,
      channelDescription:
        cleanText(channel.channel_description, 500) ||
        cleanText(detailChannel.channel_description, 500) ||
        undefined,
      categoryName: liveCategoryName,
      categoryId: liveCategoryId,
      categoryImageUrl: liveCategoryImageUrl,
      categoryTags: liveCategoryTags.length ? liveCategoryTags : undefined,
      streamLanguage: cleanText(stream?.language, 20) || undefined,
      streamThumbnailUrl: thumbnailUrl(stream?.thumbnail) || undefined,
      isMature: typeof stream?.is_mature === "boolean" ? stream.is_mature : undefined,
      followersTotal,
      followers: followers?.length ? followers : undefined,
      subscribersTotal,
      canceledSubscribersTotal,
      emotes,
      channelDetails,
      rewards: rewards?.length ? rewards : undefined,
      rewardRedemptions: rewardRedemptions?.length ? rewardRedemptions : undefined,
      livestreamStats: livestreamStats ?? undefined,
      recentBroadcasts,
    };
  } catch {
    return null;
  }
}
