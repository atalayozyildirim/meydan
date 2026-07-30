import type { MentionTextItem } from "../../components/MentionText";
import type { SpotifyPlaylist } from "../../lib/platformApis/spotify";

export type FeedComment = {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorPhoto?: string;
  text: string;
  quote?: FeedCommentQuote;
  mentions?: MentionTextItem[];
  gifUrl?: string;
  spotifyPlaylist?: SpotifyPlaylist;
  likes: number;
  viewerReaction?: "like" | null;
  createdAt: string;
  replies?: FeedCommentReply[];
};

export type FeedCommentReply = {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorPhoto?: string;
  text: string;
  quote?: FeedCommentQuote;
  mentions?: MentionTextItem[];
  gifUrl?: string;
  spotifyPlaylist?: SpotifyPlaylist;
  likes: number;
  viewerReaction?: "like" | null;
  createdAt: string;
};

export type FeedCommentQuote = {
  authorName: string;
  text: string;
  sourceId?: string;
  createdAt?: string;
};

export type FeedSupportLeader = {
  supporterId?: string;
  displayName: string;
  username?: string;
  photoURL?: string;
  badges?: string[];
  amount: number;
  supportCount: number;
  topAmount: number;
  lastSupportedAt?: string;
};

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
  text: string;
  mentions?: MentionTextItem[];
  imageUrl?: string;
  quote?: {
    postId: string;
    authorId: string;
    authorName: string;
    text?: string;
    imageUrl?: string;
    createdAt?: string;
  };
  spotifyPlaylist?: SpotifyPlaylist;
  poll?: FeedPoll;
  createdAt: string;
  likes: number;
  viewerReaction?: "like" | null;
  supportTotal: number;
  supportCount: number;
  supportLeaderboard?: FeedSupportLeader[];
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

export type FeedRealtimeEvent =
  | { type: "feed:post-created"; post: FeedPost }
  | { type: "feed:post-updated"; post: FeedPost }
  | { type: "feed:post-deleted"; id: string };

export function formatTime(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export const FEED_POST_DETAIL_FIELDS = /* GraphQL */ `
  id
  authorId
  authorName
  authorUsername
  authorPhoto
  authorBadge
  authorBadges
  authorRole
  authorIsAdmin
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
    quote {
      authorName
      text
      sourceId
      createdAt
    }
    imageUrl
    createdAt
  }
  createdAt
  likes
  viewerReaction
  supportTotal
  supportCount
  supportLeaderboard {
    supporterId
    displayName
    username
    photoURL
    badges
    amount
    supportCount
    topAmount
    lastSupportedAt
  }
  replies
  poll {
    question
    totalVotes
    viewerOptionId
    options {
      id
      text
      quote {
        authorName
        text
        sourceId
        createdAt
      }
      votes
    }
  }
  spotifyPlaylist {
    kind
    url
    embedUrl
  }
  comments {
    id
    authorId
    authorName
    authorPhoto
    text
    mentions {
      uid
      username
      displayName
    }
    gifUrl
    likes
    viewerReaction
    createdAt
    spotifyPlaylist {
      kind
      url
      embedUrl
    }
    replies {
      id
      authorId
      authorName
      authorPhoto
      text
      mentions {
        uid
        username
        displayName
      }
      gifUrl
      likes
      viewerReaction
      createdAt
      spotifyPlaylist {
        kind
        url
        embedUrl
      }
    }
  }
`;

export const FEED_POST_QUERY = /* GraphQL */ `
  query FeedPost($id: ID!, $viewerId: String) {
    feedPost(id: $id, viewerId: $viewerId) {
      ${FEED_POST_DETAIL_FIELDS}
    }
  }
`;

export const REACT_TO_FEED_POST_MUTATION = /* GraphQL */ `
  mutation ReactToFeedPost($input: FeedReactionInput!) {
    reactToFeedPost(input: $input) {
      post {
        ${FEED_POST_DETAIL_FIELDS}
      }
    }
  }
`;

export const VOTE_FEED_POLL_MUTATION = /* GraphQL */ `
  mutation VoteFeedPoll($input: VoteFeedPollInput!) {
    voteFeedPoll(input: $input) {
      post {
        ${FEED_POST_DETAIL_FIELDS}
      }
    }
  }
`;

export const ADD_FEED_COMMENT_MUTATION = /* GraphQL */ `
  mutation AddFeedComment($input: AddFeedCommentInput!) {
    addFeedComment(input: $input) {
      post {
        ${FEED_POST_DETAIL_FIELDS}
      }
    }
  }
`;

export const ADD_FEED_COMMENT_REPLY_MUTATION = /* GraphQL */ `
  mutation AddFeedCommentReply($input: AddFeedCommentReplyInput!) {
    addFeedCommentReply(input: $input) {
      post {
        ${FEED_POST_DETAIL_FIELDS}
      }
    }
  }
`;

export const LIKE_FEED_COMMENT_MUTATION = /* GraphQL */ `
  mutation LikeFeedComment($input: LikeFeedCommentInput!) {
    likeFeedComment(input: $input) {
      post {
        ${FEED_POST_DETAIL_FIELDS}
      }
    }
  }
`;

export const SUPPORT_FEED_POST_MUTATION = /* GraphQL */ `
  mutation SupportFeedPost($input: SupportFeedPostInput!) {
    supportFeedPost(input: $input) {
      post {
        ${FEED_POST_DETAIL_FIELDS}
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

export const DELETE_FEED_POST_MUTATION = /* GraphQL */ `
  mutation DeleteFeedPost($id: ID!) {
    deleteFeedPost(id: $id) {
      ok
    }
  }
`;

export const DELETE_FEED_COMMENT_MUTATION = /* GraphQL */ `
  mutation DeleteFeedComment($input: DeleteFeedCommentInput!) {
    deleteFeedComment(input: $input) {
      post {
        ${FEED_POST_DETAIL_FIELDS}
      }
    }
  }
`;
