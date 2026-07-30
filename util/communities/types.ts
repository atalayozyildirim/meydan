export type Community = {
  id: string;
  name: string;
  avatarUrl?: string;
  description?: string;
  creatorId: string;
  creatorName?: string;
  badgeId: string;
  memberCount: number;
  joined: boolean;
  boosted?: boolean;
  createdAt: string;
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
  imageUrl?: string;
  poll?: FeedPoll;
  quote?: {
    postId: string;
    authorId: string;
    authorName: string;
    text?: string;
    imageUrl?: string;
    createdAt?: string;
  };
  createdAt: string;
  likes: number;
  supportTotal: number;
  supportCount: number;
  replies: number;
  viewerReaction?: "like" | null;
  communityId?: string;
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
