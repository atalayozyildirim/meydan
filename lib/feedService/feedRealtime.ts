import { EventEmitter } from "node:events";

export type RealtimeFeedPost = {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  authorBadge?: string;
  authorBadges?: string[];
  text: string;
  imageUrl?: string;
  createdAt: string;
  likes: number;
  viewerReaction?: "like" | null;
  supportTotal?: number;
  supportCount?: number;
  replies: number;
};

export type FeedRealtimeEvent =
  | { type: "feed:post-created"; post: RealtimeFeedPost }
  | { type: "feed:post-updated"; post: RealtimeFeedPost }
  | { type: "feed:post-deleted"; id: string };

const globalFeedBus = globalThis as typeof globalThis & {
  __meydanFeedBus?: EventEmitter;
};

export const feedRealtimeBus = globalFeedBus.__meydanFeedBus ?? new EventEmitter();

globalFeedBus.__meydanFeedBus = feedRealtimeBus;

export function emitFeedEvent(event: FeedRealtimeEvent) {
  feedRealtimeBus.emit("feed-event", event);
}
