export type TwitchIrcMessage = {
  viewerName: string;
  message: string;
  externalId?: string;
  createdAt?: Date;
};

export type KickChannelInfo = {
  id?: number | string;
  slug?: string;
  broadcaster_user_id?: number | string;
  active_subscribers_count?: number | string;
  canceled_subscribers_count?: number | string;
  banner_picture?: string;
  category?: {
    id?: number | string;
    name?: string;
    thumbnail?: string;
  } | null;
  channel_description?: string;
  chatroom?: {
    id?: number | string;
  };
  stream?: {
    is_live?: boolean;
    viewer_count?: number;
    custom_tags?: string[];
    language?: string;
    thumbnail?: string;
  } | null;
};

export type KickPusherEnvelope = {
  event?: string;
  channel?: string;
  data?: unknown;
};

export type KickChatPayload = {
  id?: number | string;
  message_id?: number | string;
  content?: string;
  message?: string | { content?: string; text?: string };
  created_at?: string;
  sender?: {
    username?: string;
    name?: string;
    slug?: string;
  };
  user?: {
    username?: string;
    name?: string;
    slug?: string;
  };
};

export type KickRuntimeConnection = {
  uid: string;
  provider: "kick";
  providerUserId: string;
  login: string;
  chatroomId?: string;
  kickChannelId?: string;
  chatRuntime?: PlatformConnection["chatRuntime"];
  accessToken?: PlatformConnection["accessToken"];
};
import type { PlatformConnection } from "../platformApis/platformConnections";
