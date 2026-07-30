import { NextResponse } from "next/server";
import { isOwnerAdminEmail } from "../../../lib/admin/adminPolicy";
import { normalizeBadgeIds } from "../../../lib/badge/badges";
import { cacheJson } from "../../../lib/cache/redis";
import { repairProfileCreatorLinks } from "../../../lib/creator/creatorLinksRepair";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import {
  createFeedPost,
  deleteFeedComment,
  deleteFeedPost,
  getFeedPost,
  listFeedPosts,
  supportFeedPost,
  updateFeedPost,
  voteFeedPoll,
} from "../../../lib/feedService/feedService";
import { isTransientMongoError } from "../../../lib/feedService/following";
import { sendFire, withdrawFire } from "../../../lib/fire/fireService";
import { resolveEarnedBadgeIds } from "../../../lib/profile/profileBadges";
import { createReport } from "../../../lib/security/reportService";
import { verifyAuthToken } from "../../../lib/server/serverAuth";
import { proxiedImageUrl } from "../../../lib/util/imageProxy";

type GraphQLBody = {
  query?: string;
  variables?: Record<string, unknown>;
};

function graphQLData(data: Record<string, unknown>) {
  return NextResponse.json({ data });
}

function graphQLError(error: unknown, status = 400) {
  const httpStatus = status >= 500 ? 200 : status;
  return NextResponse.json(
    {
      errors: [
        {
          message:
            error instanceof Error ? error.message : "GraphQL istegi tamamlanamadi.",
          extensions: status >= 500 ? { httpStatus: status } : undefined,
        },
      ],
    },
    { status: httpStatus },
  );
}

function getInput<T extends Record<string, unknown>>(
  variables: Record<string, unknown>,
) {
  return (variables.input ?? {}) as T;
}

type GraphQLProfile = {
  uid: string;
  email?: string;
  displayName?: string;
  username?: string;
  birthDate?: string;
  photoURL?: string;
  badge?: string;
  badges?: string[];
  requestedBadge?: string;
  role?: string;
  about?: string;
  isVerifiedAlevi?: boolean;
  verificationStatus?: string;
  isBanned?: boolean;
  isAdmin?: boolean;
  tokenBalance?: number;
  supportBalance?: number;
  influencerApprovedAt?: string;
  creatorLinks?: {
    channelName?: string;
    primaryPlatform?: string;
    kickUsername?: string;
    twitchUsername?: string;
    youtubeUrl?: string;
    liveUrl?: string;
    note?: string;
  };
  creatorLanding?: {
    enabled?: boolean;
    show_support_feed?: boolean;
    theme?: "spotlight" | "neon" | "minimal";
    headline?: string;
    subheadline?: string;
    metaTitle?: string;
    metaIconUrl?: string;
    heroImageUrl?: string;
    heroGalleryUrls?: string[];
    accentColor?: string;
    ctaLabel?: string;
    ctaUrl?: string;
    secondaryLabel?: string;
    secondaryUrl?: string;
    sections?: Array<{
      id: string;
      type: "text" | "image" | "link";
      title?: string;
      body?: string;
      imageUrl?: string;
      url?: string;
      label?: string;
    }>;
  };
  socialLinks?: {
    instagram?: string;
    x?: string;
  };
  identityStatus?: {
    influencerApproved?: boolean;
  };
};

function cleanProfileUid(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 160) : "";
}

async function getGraphQLAuthUid(request: Request) {
  const auth = await verifyAuthToken(request).catch(() => null);
  return auth?.ok ? auth.uid : "";
}

function serializeGraphQLProfile(profile: GraphQLProfile, isSelf: boolean) {
  const storedBadges = normalizeBadgeIds(profile.badge, profile.badges);
  const isAdmin = Boolean(
    isOwnerAdminEmail(profile.email) || profile.isAdmin || profile.role === "admin",
  );
  const systemBadges = normalizeBadgeIds(
    profile.isVerifiedAlevi === true || profile.verificationStatus === "approved"
      ? "alevi"
      : undefined,
    isAdmin ? "admin" : undefined,
  );
  const visibleBadges =
    storedBadges.length > 0
      ? normalizeBadgeIds(storedBadges, systemBadges)
      : normalizeBadgeIds(
          profile.verificationStatus === "approved" ? profile.requestedBadge : undefined,
          systemBadges,
        );
  const serialized: Record<string, unknown> = {
    uid: profile.uid,
    displayName: profile.displayName,
    username: profile.username,
    photoURL: proxiedImageUrl(profile.photoURL) || profile.photoURL,
    badge: visibleBadges[0] ?? profile.badge,
    badges: visibleBadges.length ? visibleBadges : undefined,
    role: isAdmin ? "admin" : profile.role,
    about: profile.about,
    isVerifiedAlevi: profile.isVerifiedAlevi,
    verificationStatus: profile.verificationStatus,
    isBanned: profile.isBanned,
    isAdmin,
    creatorLinks: profile.creatorLinks,
    creatorLanding: profile.creatorLanding,
    socialLinks: profile.socialLinks,
    supportBalance: profile.supportBalance,
    tokenBalance: profile.tokenBalance,
    identityStatus: {
      influencerApproved: Boolean(profile.influencerApprovedAt),
    },
  };

  if (isSelf) {
    serialized.email = profile.email;
    serialized.influencerApprovedAt = profile.influencerApprovedAt;
  }

  return serialized;
}

async function getProfileForGraphQL(uidInput: unknown, request: Request) {
  if (!hasMongoConfig()) return null;
  const uid = cleanProfileUid(uidInput);
  if (!uid) return null;
  const authUid = await getGraphQLAuthUid(request);
  const isSelf = Boolean(authUid && authUid === uid);
  let db: Awaited<ReturnType<typeof getMongoDb>>;
  try {
    db = await getMongoDb();
  } catch (error) {
    if (isTransientMongoError(error)) return null;
    throw error;
  }
  const profile = await cacheJson(
    `profiles:graphql:${uid}:${isSelf ? "self" : "public"}`,
    isSelf ? 15 : 45,
    () =>
      db.collection<GraphQLProfile>("profiles").findOne(
        { uid, isBanned: { $ne: true } },
        {
          projection: {
            uid: 1,
            displayName: 1,
            username: 1,
            photoURL: 1,
            badge: 1,
            badges: 1,
            requestedBadge: 1,
            role: 1,
            about: 1,
            isVerifiedAlevi: 1,
            verificationStatus: 1,
            isBanned: 1,
            isAdmin: 1,
            tokenBalance: 1,
            supportBalance: 1,
            creatorLinks: 1,
            creatorLanding: 1,
            socialLinks: 1,
            ...(isSelf
              ? {
                  email: 1,
                  influencerApprovedAt: 1,
                }
              : {}),
          },
        },
      ),
  );
  if (!profile) return null;
  const earnedBadges = await resolveEarnedBadgeIds(
    db,
    uid,
    profile.badge,
    profile.badges,
  );
  const creatorLinks = await repairProfileCreatorLinks(
    profile.uid,
    profile.creatorLinks,
  ).catch(() => profile.creatorLinks);
  return serializeGraphQLProfile(
    {
      ...profile,
      creatorLinks,
      badge: earnedBadges[0] ?? profile.badge,
      badges: earnedBadges,
    },
    isSelf,
  );
}

// Bu endpoint GraphQL Yoga yerine hafif bir operasyon yönlendirici kullanıyor.
// Client hala GraphQL query gonderiyor; backend ise sadece uygulamada kullanılan
// operasyonları çalıştırıyor. Böylece dev/build sırasında Yoga + whatwg ponyfill
// zincirinin bellek şişirmesi engelleniyor.
async function handleGraphQL(request: Request) {
  const body = (await request.json().catch(() => null)) as GraphQLBody | null;
  const query = body?.query ?? "";
  const variables = body?.variables ?? {};

  try {
    const wantsProfile = query.includes("profile(");
    const wantsFeedPosts = query.includes("feedPosts(");
    if (wantsProfile || wantsFeedPosts) {
      const data: Record<string, unknown> = {};
      if (wantsProfile) {
        data.profile = await getProfileForGraphQL(variables.uid, request);
      }
      if (wantsFeedPosts) {
        data.feedPosts = await listFeedPosts({ ...variables, request });
      }
      return graphQLData(data);
    }

    if (query.includes("feedPost(")) {
      const result = await getFeedPost({
        id: String(variables.id ?? ""),
        viewerId: typeof variables.viewerId === "string" ? variables.viewerId : "",
        request,
      });
      return graphQLData({ feedPost: result.post });
    }

    if (query.includes("createFeedPost")) {
      const result = await createFeedPost({
        ...getInput(variables),
        request,
      });
      return graphQLData({ createFeedPost: result });
    }

    if (query.includes("reactToFeedPost")) {
      const result = await updateFeedPost({
        ...getInput(variables),
        request,
      });
      return graphQLData({ reactToFeedPost: result });
    }

    if (query.includes("voteFeedPoll")) {
      const result = await voteFeedPoll({
        ...getInput(variables),
        request,
      });
      return graphQLData({ voteFeedPoll: result });
    }

    if (query.includes("addFeedCommentReply")) {
      const result = await updateFeedPost({
        ...getInput(variables),
        action: "comment-reply",
        request,
      });
      return graphQLData({ addFeedCommentReply: result });
    }

    if (query.includes("addFeedComment")) {
      const result = await updateFeedPost({
        ...getInput(variables),
        action: "comment",
        request,
      });
      return graphQLData({ addFeedComment: result });
    }

    if (query.includes("likeFeedComment")) {
      const result = await updateFeedPost({
        ...getInput(variables),
        action: "comment-like",
        request,
      });
      return graphQLData({ likeFeedComment: result });
    }

    if (query.includes("supportFeedPost")) {
      const result = await supportFeedPost({
        ...getInput(variables),
        request,
      });
      return graphQLData({ supportFeedPost: result });
    }

    if (query.includes("sendFire")) {
      const result = await sendFire({
        ...getInput(variables),
        request,
      });
      return graphQLData({ sendFire: result });
    }

    if (query.includes("withdrawFire")) {
      const result = await withdrawFire({
        ...getInput(variables),
        request,
      });
      return graphQLData({ withdrawFire: result });
    }

    if (query.includes("deleteFeedPost")) {
      const result = await deleteFeedPost({
        id: String(variables.id ?? ""),
        request,
      });
      return graphQLData({ deleteFeedPost: result });
    }

    if (query.includes("deleteFeedComment")) {
      const result = await deleteFeedComment({
        ...getInput(variables),
        request,
      });
      return graphQLData({ deleteFeedComment: result });
    }

    if (query.includes("reportFeedPost")) {
      const result = await createReport({
        ...getInput(variables),
        type: "feed",
        request,
      });
      return graphQLData({ reportFeedPost: result });
    }

    return graphQLError(new Error("Desteklenmeyen GraphQL operasyonu."), 400);
  } catch (error) {
    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : 400;
    return graphQLError(error, status);
  }
}

export function OPTIONS(_request: Request) {
  return new NextResponse(null, { status: 204 });
}

export function GET(_request: Request) {
  return NextResponse.json({
    ok: true,
    endpoint: "/api/graphql",
    message: "GraphQL operasyonlari POST ile gonderilir.",
  });
}

export function POST(request: Request) {
  return handleGraphQL(request);
}
