import { graphqlRequest } from "../../lib/client/graphqlClient";
import { normalizeCommunityId } from "./communitySecurity";
import type { Community, FeedPost } from "./types";

const FEED_POST_FIELDS = `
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
  imageUrl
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
  supportTotal
  supportCount
  replies
  viewerReaction
  communityId
`;

const FEED_POSTS_QUERY = `
  query FeedPosts($viewerId: String, $cursor: String, $limit: Int, $source: String, $communityId: String) {
    feedPosts(viewerId: $viewerId, cursor: $cursor, limit: $limit, source: $source, communityId: $communityId) {
      configured
      nextCursor
      posts {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

const CREATE_FEED_POST_MUTATION = `
  mutation CreateFeedPost($input: CreateFeedPostInput!) {
    createFeedPost(input: $input) {
      configured
      post {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

const REACT_TO_FEED_POST_MUTATION = `
  mutation ReactToFeedPost($input: FeedReactionInput!) {
    reactToFeedPost(input: $input) {
      post {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

const VOTE_FEED_POLL_MUTATION = `
  mutation VoteFeedPoll($input: VoteFeedPollInput!) {
    voteFeedPoll(input: $input) {
      post {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

const DELETE_FEED_POST_MUTATION = `
  mutation DeleteFeedPost($id: ID!) {
    deleteFeedPost(id: $id) {
      ok
    }
  }
`;

const SUPPORT_FEED_POST_MUTATION = `
  mutation SupportFeedPost($input: SupportFeedPostInput!) {
    supportFeedPost(input: $input) {
      post {
        ${FEED_POST_FIELDS}
      }
    }
  }
`;

const REPORT_FEED_POST_MUTATION = `
  mutation ReportFeedPost($input: ReportFeedPostInput!) {
    reportFeedPost(input: $input) {
      report {
        id
      }
    }
  }
`;

async function readJson<T>(response: Response) {
  return (await response.json().catch(() => null)) as T | null;
}

function authJsonHeaders(token?: string) {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchCommunities(input: {
  viewerId?: string;
  activeCommunityId: string;
}) {
  const viewerId = input.viewerId || "";
  const activeCommunityId =
    normalizeCommunityId(input.activeCommunityId, { allowDiscover: true }) ||
    "discover";
  const response = await fetch(
    `/api/communities?viewerId=${encodeURIComponent(viewerId)}`,
  );
  if (!response.ok) return [];

  const data = await readJson<{ communities?: Community[] }>(response);
  let communities = Array.isArray(data?.communities) ? data.communities : [];

  if (
    activeCommunityId !== "discover" &&
    !communities.some((community) => community.id === activeCommunityId)
  ) {
    const detailResponse = await fetch(
      `/api/communities?communityId=${encodeURIComponent(activeCommunityId)}&viewerId=${encodeURIComponent(viewerId)}`,
    );
    if (detailResponse.ok) {
      const detailData = await readJson<{ community?: Community }>(detailResponse);
      if (detailData?.community) {
        communities = [detailData.community, ...communities];
      }
    }
  }

  return communities;
}

export async function joinCommunity(input: {
  uid: string;
  communityId: string;
  token: string;
}) {
  const communityId = normalizeCommunityId(input.communityId);
  if (!communityId) throw new Error("Gecersiz topluluk parametresi.");
  const response = await fetch("/api/communities", {
    method: "PATCH",
    headers: authJsonHeaders(input.token),
    body: JSON.stringify({
      uid: input.uid,
      communityId,
    }),
  });
  return readJson<{ ok?: boolean; community?: Community }>(response);
}

export async function updateCommunityAvatar(input: {
  uid: string;
  communityId: string;
  avatarUrl: string;
  token: string;
}) {
  const communityId = normalizeCommunityId(input.communityId);
  if (!communityId) throw new Error("Gecersiz topluluk parametresi.");
  const response = await fetch("/api/communities", {
    method: "PATCH",
    headers: authJsonHeaders(input.token),
    body: JSON.stringify({
      uid: input.uid,
      communityId,
      action: "update",
      avatarUrl: input.avatarUrl,
    }),
  });
  const payload = await readJson<{ community?: Community; error?: string }>(response);
  if (!response.ok || !payload?.community) {
    throw new Error(payload?.error || "Topluluk fotoğrafı güncellenemedi.");
  }
  return payload.community;
}

export async function deleteCommunity(input: {
  uid: string;
  communityId: string;
  token: string;
}) {
  const communityId = normalizeCommunityId(input.communityId);
  if (!communityId) throw new Error("Gecersiz topluluk parametresi.");
  const response = await fetch("/api/communities", {
    method: "DELETE",
    headers: authJsonHeaders(input.token),
    body: JSON.stringify({
      uid: input.uid,
      communityId,
    }),
  });
  const payload = await readJson<{ error?: string; ok?: boolean }>(response);
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || "Topluluk silinemedi.");
  }
  return payload;
}

export async function fetchCommunityFeed(input: {
  viewerId?: string;
  communityId: string;
}) {
  const communityId = normalizeCommunityId(input.communityId);
  if (!communityId) throw new Error("Gecersiz topluluk parametresi.");
  const data = await graphqlRequest<{
    feedPosts: { posts: FeedPost[]; nextCursor: string | null };
  }>(FEED_POSTS_QUERY, {
    viewerId: input.viewerId || "",
    communityId,
    limit: 30,
  });
  return data?.feedPosts?.posts ?? [];
}

export async function createCommunityPost(input: {
  text: string;
  authorId: string;
  authorName?: string;
  authorPhoto?: string;
  imageUrl?: string;
  gifUrl?: string;
  poll?: {
    question: string;
    options: string[];
  };
  communityId: string;
  quotePostId?: string;
}) {
  const communityId = normalizeCommunityId(input.communityId);
  if (!communityId) throw new Error("Gecersiz topluluk parametresi.");
  const result = await graphqlRequest<{
    createFeedPost: { post: FeedPost };
  }>(CREATE_FEED_POST_MUTATION, { input: { ...input, communityId } });
  return result?.createFeedPost?.post ?? null;
}

export async function reactToCommunityPost(input: {
  postId: string;
  uid: string;
  reaction: "like";
}) {
  const result = await graphqlRequest<{
    reactToFeedPost: { post: FeedPost };
  }>(REACT_TO_FEED_POST_MUTATION, { input });
  return result?.reactToFeedPost?.post ?? null;
}

export async function voteCommunityPoll(input: {
  postId: string;
  optionId: string;
  userId: string;
}) {
  const result = await graphqlRequest<{
    voteFeedPoll: { post: FeedPost };
  }>(VOTE_FEED_POLL_MUTATION, { input });
  return result?.voteFeedPoll?.post ?? null;
}

export async function deleteCommunityPost(postId: string) {
  const result = await graphqlRequest<{ deleteFeedPost: { ok: boolean } }>(
    DELETE_FEED_POST_MUTATION,
    { id: postId },
  );
  return Boolean(result?.deleteFeedPost?.ok);
}

export async function supportCommunityPost(input: {
  postId: string;
  uid: string;
  senderName: string;
  amount: number;
}) {
  const result = await graphqlRequest<{
    supportFeedPost: { post: FeedPost };
  }>(SUPPORT_FEED_POST_MUTATION, {
    input: {
      id: input.postId,
      userId: input.uid,
      senderName: input.senderName,
      amount: input.amount,
    },
  });
  return result?.supportFeedPost?.post ?? null;
}

export async function reportCommunityPost(input: {
  reporterId: string;
  reporterName: string;
  post: FeedPost;
  reason: string;
}) {
  await graphqlRequest(REPORT_FEED_POST_MUTATION, {
    input: {
      reporterId: input.reporterId,
      reporterName: input.reporterName,
      reportedUserId: input.post.authorId,
      reportedName: input.post.authorName,
      targetId: input.post.id,
      targetText: input.post.text,
      reason: input.reason,
    },
  });
}
