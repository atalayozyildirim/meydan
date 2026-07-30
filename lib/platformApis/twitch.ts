export type TwitchLiveSnapshot = {
  isLive: boolean;
  viewerCount: number;
  broadcasterId?: string;
  displayName?: string;
  profileImageUrl?: string;
  title?: string;
  startedAt?: string;
  gameId?: string;
  gameName?: string;
  categoryImageUrl?: string;
  followersTotal?: number;
  subscribersTotal?: number;
  emotes?: Array<{
    id: string;
    name: string;
    imageUrl: string;
  }>;
  recentBroadcasts?: Array<{
    id: string;
    title?: string;
    startedAt?: string;
    durationMs?: number;
    viewerCount?: number;
    views?: number;
    categoryName?: string;
    categoryImageUrl?: string;
    thumbnailUrl?: string;
  }>;
};

export type TwitchApiStatus = {
  configured: boolean;
  canReadLive: boolean;
};

type TwitchTokenResponse = {
  access_token?: string;
  expires_in?: number;
  token_type?: string;
};

let cachedAppToken: { token: string; expiresAt: number } | null = null;

export function twitchApiStatus(): TwitchApiStatus {
  const clientId = process.env.TWITCH_CLIENT_ID?.trim();
  const clientSecret = process.env.TWITCH_CLIENT_SECRET?.trim();
  const token = process.env.TWITCH_ACCESS_TOKEN?.trim();
  return {
    configured: Boolean(clientId && (token || clientSecret)),
    canReadLive: Boolean(clientId && (token || clientSecret)),
  };
}

function fetchWithTimeout(url: string | URL, init: RequestInit, timeoutMs = 3500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timeout);
  });
}

function normalizeTwitchThumbnail(value: unknown) {
  return typeof value === "string"
    ? value.replace("%{width}", "320").replace("%{height}", "180")
    : "";
}

function parseTwitchDurationMs(value: unknown) {
  if (typeof value !== "string") return undefined;
  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!match) return undefined;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const total = ((hours * 60 + minutes) * 60 + seconds) * 1000;
  return total > 0 ? total : undefined;
}

async function getTwitchAppAccessToken() {
  const clientId = process.env.TWITCH_CLIENT_ID?.trim();
  const clientSecret = process.env.TWITCH_CLIENT_SECRET?.trim();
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
    "https://id.twitch.tv/oauth2/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    },
    3500,
  ).catch(() => null);
  if (!response?.ok) return "";
  const payload = (await response
    .json()
    .catch(() => null)) as TwitchTokenResponse | null;
  const token = payload?.access_token?.trim();
  if (!token) return "";
  cachedAppToken = {
    token,
    expiresAt:
      Date.now() + Math.max(60, Number(payload?.expires_in ?? 3600) - 60) * 1000,
  };
  return token;
}

async function twitchApiGet<T>(
  url: string,
  clientId: string,
  tokens: Array<string | undefined>,
) {
  for (const token of tokens) {
    if (!token) continue;
    const response = await fetchWithTimeout(
      url,
      {
        headers: {
          "Client-Id": clientId,
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
      3500,
    ).catch(() => null);
    if (!response?.ok) continue;
    return (await response.json().catch(() => null)) as T | null;
  }
  return null;
}

export async function fetchTwitchLiveSnapshot(
  login: string,
  userAccessToken?: string,
): Promise<TwitchLiveSnapshot | null> {
  const clientId = process.env.TWITCH_CLIENT_ID?.trim();
  const token =
    userAccessToken ||
    process.env.TWITCH_ACCESS_TOKEN?.trim() ||
    (await getTwitchAppAccessToken());
  const safeLogin = login.replace(/^@+/, "").trim();
  if (!clientId || !token || !safeLogin) return null;

  try {
    const usersRes = await fetchWithTimeout(
      `https://api.twitch.tv/helix/users?login=${encodeURIComponent(safeLogin)}`,
      {
        headers: {
          "Client-Id": clientId,
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
      3500,
    );
    if (!usersRes.ok) return null;
    const usersPayload = (await usersRes.json()) as {
      data?: Array<{
        id: string;
        display_name?: string;
        profile_image_url?: string;
      }>;
    };
    const user = usersPayload.data?.[0];
    const userId = user?.id;
    if (!userId) return null;

    const streamsRes = await fetchWithTimeout(
      `https://api.twitch.tv/helix/streams?user_id=${encodeURIComponent(userId)}`,
      {
        headers: {
          "Client-Id": clientId,
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
      3500,
    );
    if (!streamsRes.ok) {
      return { isLive: false, viewerCount: 0 };
    }
    const streamsPayload = (await streamsRes.json()) as {
      data?: Array<{
        viewer_count?: number;
        title?: string;
        started_at?: string;
        game_id?: string;
        game_name?: string;
      }>;
    };
    const stream = streamsPayload.data?.[0];
    const appToken = userAccessToken ? await getTwitchAppAccessToken() : "";
    const authTokens = [token, appToken];
    const [followersPayload, subscriptionsRes, emotesRes, clipsRes, videosRes] =
      await Promise.all([
        twitchApiGet<{ total?: number }>(
          `https://api.twitch.tv/helix/channels/followers?broadcaster_id=${encodeURIComponent(userId)}&first=1`,
          clientId,
          authTokens,
        ),
        fetchWithTimeout(
          `https://api.twitch.tv/helix/subscriptions?broadcaster_id=${encodeURIComponent(userId)}&first=1`,
          {
            headers: {
              "Client-Id": clientId,
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          },
          3500,
        ).catch(() => null),
        fetchWithTimeout(
          `https://api.twitch.tv/helix/chat/emotes?broadcaster_id=${encodeURIComponent(userId)}`,
          {
            headers: {
              "Client-Id": clientId,
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          },
          3500,
        ).catch(() => null),
        fetchWithTimeout(
          `https://api.twitch.tv/helix/clips?broadcaster_id=${encodeURIComponent(userId)}&first=10`,
          {
            headers: {
              "Client-Id": clientId,
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          },
          3500,
        ).catch(() => null),
        fetchWithTimeout(
          `https://api.twitch.tv/helix/videos?user_id=${encodeURIComponent(userId)}&first=10&type=archive`,
          {
            headers: {
              "Client-Id": clientId,
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          },
          3500,
        ).catch(() => null),
      ]);
    let followersTotal: number | undefined;
    followersTotal =
      typeof followersPayload?.total === "number"
        ? Math.max(0, Math.round(followersPayload.total))
        : undefined;
    let subscribersTotal: number | undefined;
    if (subscriptionsRes?.ok) {
      const subscriptionsPayload = (await subscriptionsRes
        .json()
        .catch(() => null)) as {
        total?: number;
      } | null;
      subscribersTotal =
        typeof subscriptionsPayload?.total === "number"
          ? Math.max(0, Math.round(subscriptionsPayload.total))
          : undefined;
    }
    let emotes: TwitchLiveSnapshot["emotes"];
    if (emotesRes?.ok) {
      const emotesPayload = (await emotesRes.json().catch(() => null)) as {
        data?: Array<{
          id?: string;
          name?: string;
          images?: {
            url_1x?: string;
            url_2x?: string;
            url_4x?: string;
          };
        }>;
      } | null;
      emotes = (emotesPayload?.data ?? [])
        .map((item) => ({
          id: item.id ?? item.name ?? "",
          name: item.name ?? "",
          imageUrl:
            item.images?.url_2x ?? item.images?.url_4x ?? item.images?.url_1x ?? "",
        }))
        .filter((item) => item.id && item.name && item.imageUrl)
        .slice(0, 18);
    }
    const clipsPayload = clipsRes?.ok
      ? ((await clipsRes.json().catch(() => null)) as {
          data?: Array<{
            id?: string;
            title?: string;
            view_count?: number;
            created_at?: string;
            game_id?: string;
            thumbnail_url?: string;
          }>;
        } | null)
      : null;
    const videosPayload = videosRes?.ok
      ? ((await videosRes.json().catch(() => null)) as {
          data?: Array<{
            id?: string;
            title?: string;
            view_count?: number;
            created_at?: string;
            duration?: string;
            thumbnail_url?: string;
          }>;
        } | null)
      : null;
    const recentBroadcasts = [
      ...(clipsPayload?.data ?? []).map((item) => ({
        id: item.id ?? "",
        title: item.title,
        startedAt: item.created_at,
        views: Math.max(0, Math.round(Number(item.view_count ?? 0))),
        thumbnailUrl: normalizeTwitchThumbnail(item.thumbnail_url),
      })),
      ...(videosPayload?.data ?? []).map((item) => ({
        id: item.id ?? "",
        title: item.title,
        startedAt: item.created_at,
        durationMs: parseTwitchDurationMs(item.duration),
        views: Math.max(0, Math.round(Number(item.view_count ?? 0))),
        thumbnailUrl: normalizeTwitchThumbnail(item.thumbnail_url),
      })),
    ]
      .filter((item) => item.id)
      .sort((first, second) => Number(second.views ?? 0) - Number(first.views ?? 0))
      .slice(0, 10);

    if (!stream) {
      return {
        isLive: false,
        viewerCount: 0,
        broadcasterId: userId,
        displayName: user.display_name,
        profileImageUrl: user.profile_image_url,
        followersTotal,
        subscribersTotal,
        emotes,
        recentBroadcasts,
      };
    }
    let categoryImageUrl = "";
    if (stream.game_id) {
      const gamesRes = await fetchWithTimeout(
        `https://api.twitch.tv/helix/games?id=${encodeURIComponent(stream.game_id)}`,
        {
          headers: {
            "Client-Id": clientId,
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        },
        3500,
      );
      if (gamesRes.ok) {
        const gamesPayload = (await gamesRes.json().catch(() => null)) as {
          data?: Array<{ box_art_url?: string }>;
        } | null;
        categoryImageUrl =
          gamesPayload?.data?.[0]?.box_art_url
            ?.replace("{width}", "300")
            .replace("{height}", "400") ?? "";
      }
    }
    return {
      isLive: true,
      viewerCount: Math.max(0, Number(stream.viewer_count ?? 0)),
      broadcasterId: userId,
      displayName: user.display_name,
      profileImageUrl: user.profile_image_url,
      title: stream.title,
      startedAt: stream.started_at,
      gameId: stream.game_id,
      gameName: stream.game_name,
      categoryImageUrl: categoryImageUrl || undefined,
      followersTotal,
      subscribersTotal,
      emotes,
      recentBroadcasts,
    };
  } catch {
    return null;
  }
}
