import { listFeedPosts } from "../../lib/feedService/feedService";
import FeedPageClient from "./FeedPageClient";
import type { FeedPost } from "./feedPageUtils";

export const dynamic = "force-dynamic";

type InitialFeed = {
  configured: boolean;
  posts: FeedPost[];
  nextCursor?: string | null;
  source: "explore" | "following";
};

async function getInitialFeed(): Promise<InitialFeed> {
  try {
    const data = await listFeedPosts({
      source: "explore",
      limit: 20,
    });

    return {
      configured: data.configured !== false,
      posts: data.posts as FeedPost[],
      nextCursor: data.nextCursor ?? null,
      source: "explore",
    };
  } catch {
    return {
      configured: false,
      posts: [],
      nextCursor: null,
      source: "explore",
    };
  }
}

export default async function FeedPage() {
  const initialFeed = await getInitialFeed();

  return <FeedPageClient initialFeed={initialFeed} />;
}
