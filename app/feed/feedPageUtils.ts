import type { MentionTextItem } from "../../components/MentionText";
import type { SpotifyPlaylist } from "../../lib/platformApis/spotify";

export type FeedPost = {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorPhoto?: string;
  authorBadge?: string;
  authorBadges?: string[];
  authorRole?: string;
  authorIsAdmin?: boolean;
  authorBoosted?: boolean;
  text: string;
  mentions?: MentionTextItem[];
  imageUrl?: string;
  spotifyPlaylist?: SpotifyPlaylist;
  quote?: {
    postId: string;
    authorId: string;
    authorName: string;
    text?: string;
    imageUrl?: string;
    createdAt?: string;
  };
  poll?: FeedPoll;
  createdAt: string;
  likes: number;
  viewerReaction?: "like" | null;
  viewerFollowsAuthor?: boolean;
  supportTotal: number;
  supportCount: number;
  replies: number;
  comments?: FeedComment[];
};

export type FeedPoll = {
  question: string;
  totalVotes: number;
  viewerOptionId?: string;
  options: Array<{
    id: string;
    text: string;
    votes: number;
  }>;
};

export type FeedComment = {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  createdAt: string;
};

export type FeedRealtimeEvent =
  | { type: "feed:post-created"; post: FeedPost }
  | { type: "feed:post-updated"; post: FeedPost }
  | { type: "feed:post-deleted"; id: string };

export const FEED_POST_FIELDS = /* GraphQL */ `
  id
  authorId
  authorName
  authorUsername
  authorPhoto
  authorBadge
  authorBadges
  authorRole
  authorIsAdmin
  authorBoosted
  viewerFollowsAuthor
  text
  mentions {
    uid
    username
    displayName
  }
  imageUrl
  quote {
    postId
    authorId
    authorName
    text
    imageUrl
    createdAt
  }
  createdAt
  likes
  viewerReaction
  supportTotal
  supportCount
  replies
  poll {
    question
    totalVotes
    viewerOptionId
    options {
      id
      text
      votes
    }
  }
  spotifyPlaylist {
    kind
    url
    embedUrl
  }
`;

export const FEED_POSTS_QUERY = /* GraphQL */ `
  query FeedPosts($viewerId: String, $cursor: String, $limit: Int, $source: String) {
    feedPosts(viewerId: $viewerId, cursor: $cursor, limit: $limit, source: $source) {
      configured
      nextCursor
      posts {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

export const CREATE_FEED_POST_MUTATION = /* GraphQL */ `
  mutation CreateFeedPost($input: CreateFeedPostInput!) {
    createFeedPost(input: $input) {
      configured
      post {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

export const REACT_TO_FEED_POST_MUTATION = /* GraphQL */ `
  mutation ReactToFeedPost($input: FeedReactionInput!) {
    reactToFeedPost(input: $input) {
      post {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

export const VOTE_FEED_POLL_MUTATION = /* GraphQL */ `
  mutation VoteFeedPoll($input: VoteFeedPollInput!) {
    voteFeedPoll(input: $input) {
      post {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

export const REPORT_FEED_POST_MUTATION = /* GraphQL */ `
  mutation ReportFeedPost($input: ReportFeedPostInput!) {
    reportFeedPost(input: $input) {
      report {
        id
      }
    }
  }
`;

export const SUPPORT_FEED_POST_MUTATION = /* GraphQL */ `
  mutation SupportFeedPost($input: SupportFeedPostInput!) {
    supportFeedPost(input: $input) {
      post {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

export const DELETE_FEED_POST_MUTATION = /* GraphQL */ `
  mutation DeleteFeedPost($id: ID!, $role: String!) {
    deleteFeedPost(id: $id, role: $role) {
      ok
    }
  }
`;

export function formatTime(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function uniquePosts(posts: FeedPost[]) {
  const seen = new Set<string>();
  return posts.filter((post) => {
    if (seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
}

export function upsertPost(posts: FeedPost[], nextPost: FeedPost) {
  const exists = posts.some((post) => post.id === nextPost.id);
  if (exists) {
    return posts.map((post) =>
      post.id === nextPost.id
        ? {
            ...nextPost,
            viewerReaction: post.viewerReaction ?? nextPost.viewerReaction,
          }
        : post,
    );
  }

  return uniquePosts([
    nextPost,
    ...posts.filter((post) => !post.id.startsWith("sample-")),
  ]);
}

export function shouldShowAd(index: number) {
  return index === 1 || (index > 1 && (index + 1) % 6 === 0);
}
