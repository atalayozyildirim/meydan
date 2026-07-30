import type { ObjectId } from "mongodb";
import type { SpotifyPlaylist } from "../platformApis/spotify";

export type FeedMention = {
  uid: string;
  username: string;
  displayName?: string;
};

export type FeedCommentReply = {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorPhoto?: string;
  text: string;
  quote?: FeedCommentQuote;
  mentions?: FeedMention[];
  gifUrl?: string;
  spotifyPlaylist?: SpotifyPlaylist;
  likes?: string[];
  createdAt: Date;
};

export type FeedComment = FeedCommentReply & {
  likes?: string[];
  replies?: FeedCommentReply[];
};

export type FeedPollOption = {
  id: string;
  text: string;
  votes: string[];
};

export type FeedPoll = {
  question: string;
  options: FeedPollOption[];
  createdAt: Date;
};

export type FeedQuote = {
  postId: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  text?: string;
  imageUrl?: string;
  createdAt?: Date;
};

export type FeedCommentQuote = {
  authorName: string;
  text: string;
  sourceId?: string;
  createdAt?: Date;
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
  lastSupportedAt?: Date;
};

export type FeedPost = {
  id?: string;
  _id?: ObjectId;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorPhoto?: string;
  authorBadge?: string;
  authorBadges?: string[];
  authorRole?: string;
  authorIsAdmin?: boolean;
  text: string;
  mentions?: FeedMention[];
  imageUrl?: string;
  spotifyPlaylist?: SpotifyPlaylist;
  poll?: FeedPoll;
  quote?: FeedQuote;
  createdAt: Date;
  likes: string[];
  supportTotal?: number;
  supportCount?: number;
  supportLeaderboard?: FeedSupportLeader[];
  replies: number;
  comments?: FeedComment[];
  communityId?: string;
};

export type SerializedFeedPost = Omit<
  FeedPost,
  "_id" | "createdAt" | "likes" | "comments" | "poll" | "quote" | "supportLeaderboard"
> & {
  id: string;
  createdAt: string;
  likes: number;
  viewerReaction: "like" | null;
  viewerFollowsAuthor?: boolean;
  supportTotal: number;
  supportCount: number;
  supportLeaderboard?: Array<
    Omit<FeedSupportLeader, "lastSupportedAt"> & { lastSupportedAt?: string }
  >;
  authorBoosted?: boolean;
  poll?: {
    question: string;
    totalVotes: number;
    viewerOptionId?: string;
    options: Array<{
      id: string;
      text: string;
      votes: number;
    }>;
  };
  quote?: Omit<FeedQuote, "createdAt"> & {
    createdAt?: string;
  };
  comments?: Array<
    Omit<FeedComment, "createdAt" | "likes" | "replies" | "quote"> & {
      createdAt: string;
      quote?: Omit<FeedCommentQuote, "createdAt"> & { createdAt?: string };
      likes: number;
      viewerReaction: "like" | null;
      replies?: Array<
        Omit<FeedCommentReply, "createdAt" | "likes" | "quote"> & {
          createdAt: string;
          quote?: Omit<FeedCommentQuote, "createdAt"> & { createdAt?: string };
          likes: number;
          viewerReaction: "like" | null;
        }
      >;
    }
  >;
  communityId?: string;
};

export type ProfileDisplay = {
  uid: string;
  email?: string;
  displayName?: string;
  username?: string;
  photoURL?: string;
  badge?: string;
  badges?: string[];
  role?: string;
  isAdmin?: boolean;
  isBanned?: boolean;
  boostExpiresAt?: string;
  profileBoostExpiresAt?: string;
  feedBoostExpiresAt?: string;
};

export type MentionProfile = {
  uid: string;
  username?: string;
  displayName?: string;
  isBanned?: boolean;
};

export type FollowedProfile = {
  uid: string;
  displayName: string;
  username?: string;
  photoURL?: string;
  badge?: string;
  badges?: string[];
  role?: string;
  isAdmin?: boolean;
  followedAt?: string;
};
