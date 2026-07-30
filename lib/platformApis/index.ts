import {
  getConnectedProvider,
  getValidProviderAccessToken,
  kickConnectionHasEventSubscription,
} from "./platformConnections";
import { getProviderChatRuntime } from "../providerChatRuntime/providerChatRuntimeStore";
import type { StreamPlatformConfig } from "../studio/studioPlatform";
import { fetchKickLiveSnapshot, kickApiStatus } from "./kick";
import { fetchTwitchLiveSnapshot, twitchApiStatus } from "./twitch";

export type PlatformIntegrationStatus = {
  platformId: string;
  label: string;
  ingestReady: boolean;
  apiReady: boolean;
  liveApiReady: boolean;
  live?: {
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
    followers?: Array<{
      id?: string;
      username: string;
      displayName?: string;
      profileImageUrl?: string;
      followedAt?: string;
      channelSlug?: string;
      verified?: boolean;
    }>;
    subscribersTotal?: number;
    canceledSubscribersTotal?: number;
    emotes?: Array<{
      id: string;
      name: string;
      imageUrl: string;
    }>;
    channelDetails?: Array<{
      id: string;
      label: string;
      value: string;
      imageUrl?: string;
    }>;
    rewards?: Array<{
      id: string;
      title: string;
      cost: number;
      description?: string;
      backgroundColor?: string;
      enabled?: boolean;
      paused?: boolean;
      userInputRequired?: boolean;
    }>;
    rewardRedemptions?: Array<{
      id: string;
      rewardId?: string;
      rewardTitle?: string;
      username?: string;
      userInput?: string;
      status?: string;
      redeemedAt?: string;
    }>;
    livestreamStats?: {
      currentLivestreams?: number;
      currentViewers?: number;
    };
    recentBroadcasts?: Array<{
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
    }>;
  };
  connected?: boolean;
  subscriptionReady?: boolean;
  chatRuntime?: {
    status?: string;
    login?: string;
    chatroomId?: string;
    kickChannelId?: string;
    channelCandidates?: string[];
    lastSubscribedChannel?: string;
    lastEvent?: string;
    lastEventAt?: string;
    lastMessageAt?: string;
    lastError?: string;
    updatedAt?: string;
  };
  lastError?: string;
};

function connectionLiveFallback(
  connection: Awaited<ReturnType<typeof getConnectedProvider>>,
): PlatformIntegrationStatus["live"] | undefined {
  if (!connection) return undefined;
  return {
    isLive: false,
    viewerCount: 0,
    broadcasterId: connection.providerUserId,
    displayName: connection.displayName || connection.login,
    profileImageUrl: connection.profileImageUrl,
  };
}

export async function resolvePlatformIntegration(
  platform: StreamPlatformConfig,
  uid?: string,
): Promise<PlatformIntegrationStatus> {
  if (platform.id === "twitch") {
    const twitch = twitchApiStatus();
    const connection = uid
      ? await getConnectedProvider(uid, "twitch").catch(() => null)
      : null;
    const userToken = connection
      ? await getValidProviderAccessToken(connection).catch(() => undefined)
      : undefined;
    const lookupHandle = connection?.login || platform.handle;
    const live = lookupHandle
      ? await fetchTwitchLiveSnapshot(lookupHandle, userToken)
      : null;
    const fallbackLive = connectionLiveFallback(connection);
    return {
      platformId: platform.id,
      label: platform.label,
      ingestReady: Boolean(connection),
      apiReady: Boolean(connection) || twitch.configured,
      liveApiReady: Boolean(connection) || twitch.canReadLive,
      live: live
        ? {
            isLive: live.isLive,
            viewerCount: live.viewerCount,
            broadcasterId: live.broadcasterId ?? fallbackLive?.broadcasterId,
            displayName: live.displayName || fallbackLive?.displayName,
            profileImageUrl: live.profileImageUrl || fallbackLive?.profileImageUrl,
            title: live.title,
            categoryName: live.gameName,
            categoryImageUrl: live.categoryImageUrl,
            followersTotal: live.followersTotal,
            subscribersTotal: live.subscribersTotal,
            emotes: live.emotes,
            recentBroadcasts: live.recentBroadcasts,
          }
        : fallbackLive,
    };
  }

  if (platform.id === "kick") {
    const kick = kickApiStatus();
    const connection = uid
      ? await getConnectedProvider(uid, "kick").catch(() => null)
      : null;
    const storedRuntime = uid
      ? await getProviderChatRuntime(uid, "kick").catch(() => null)
      : null;
    const userToken = connection
      ? await getValidProviderAccessToken(connection).catch(() => undefined)
      : undefined;
    const lookupHandle = connection?.login || platform.handle;
    const live = lookupHandle
      ? await fetchKickLiveSnapshot(lookupHandle, userToken, connection?.providerUserId)
      : null;
    const fallbackLive = connectionLiveFallback(connection);
    const subscriptionReady = kickConnectionHasEventSubscription(connection);
    const runtime = connection?.chatRuntime ?? storedRuntime ?? undefined;
    const chatRuntimeConnected = runtime?.status === "connected";
    const chatRuntimeError = runtime?.lastError;
    const chatRuntime = runtime
      ? {
          status: runtime.status,
          login: runtime.login,
          chatroomId: runtime.chatroomId,
          kickChannelId: runtime.kickChannelId,
          channelCandidates: runtime.channelCandidates,
          lastSubscribedChannel: runtime.lastSubscribedChannel,
          lastEvent: runtime.lastEvent,
          updatedAt: runtime.updatedAt?.toISOString(),
          lastEventAt: runtime.lastEventAt?.toISOString(),
          lastMessageAt: runtime.lastMessageAt?.toISOString(),
          lastError: runtime.lastError,
        }
      : undefined;
    return {
      platformId: platform.id,
      label: platform.label,
      connected: Boolean(connection),
      subscriptionReady: subscriptionReady || chatRuntimeConnected,
      ingestReady:
        chatRuntimeConnected ||
        runtime?.status === "subscribed" ||
        subscriptionReady ||
        kick.botReady,
      apiReady: Boolean(connection) || kick.apiReady,
      liveApiReady: Boolean(connection) || kick.apiReady,
      chatRuntime,
      lastError: chatRuntimeError || connection?.lastError,
      live: live
        ? {
            isLive: live.isLive,
            viewerCount: live.viewerCount,
            broadcasterId: live.broadcasterId ?? fallbackLive?.broadcasterId,
            displayName: live.displayName || fallbackLive?.displayName,
            profileImageUrl: live.profileImageUrl || fallbackLive?.profileImageUrl,
            bannerImageUrl: live.bannerImageUrl,
            title: live.title,
            channelDescription: live.channelDescription,
            categoryName: live.categoryName,
            categoryId: live.categoryId,
            categoryImageUrl: live.categoryImageUrl,
            categoryTags: live.categoryTags,
            streamLanguage: live.streamLanguage,
            streamThumbnailUrl: live.streamThumbnailUrl,
            isMature: live.isMature,
            followersTotal: live.followersTotal,
            followers: live.followers,
            subscribersTotal: live.subscribersTotal,
            canceledSubscribersTotal: live.canceledSubscribersTotal,
            emotes: live.emotes,
            channelDetails: live.channelDetails,
            rewards: live.rewards,
            rewardRedemptions: live.rewardRedemptions,
            livestreamStats: live.livestreamStats,
            recentBroadcasts: live.recentBroadcasts,
          }
        : fallbackLive,
    };
  }

  return {
    platformId: platform.id,
    label: platform.label,
    ingestReady: Boolean(process.env.KICK_CHAT_BOT_SECRET?.trim()),
    apiReady: false,
    liveApiReady: false,
  };
}
