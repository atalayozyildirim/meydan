import { type Db, ObjectId } from "mongodb";
import { isAdminAuth } from "../admin/adminAuth";
import { deleteCacheByPrefix } from "../cache/redis";
import {
  applyContentSafetyBan,
  evaluateContentSafetyWithModel,
} from "../../lib/util/contentSafety";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { getSpotifyPlaylist } from "../platformApis/spotify";
import { createNotification } from "../util/notifications";
import { normalizeCommunityId } from "../../util/communities/communitySecurity";
import { requireApprovedUser } from "./auth";
import { emitFeedEvent } from "./feedRealtime";
import { notifyFeedMentions, resolveFeedMentions } from "./mentions";
import {
  getProfileBadges,
  serializeFeedPost,
  serializeMongoFeedPost,
} from "./serialize";
import {
  ApiError,
  assertContentBotGuard,
  assertRateLimit,
  assertSafeBody,
  AUTHOR_PROFILE_PROJECTION,
  cleanGifUrl,
  cleanImageUrl,
  cleanPoll,
  cleanText,
  countPostReplies,
  extractMentionUsernames,
  localPosts,
  MAX_LOCAL_POSTS,
} from "./shared";
import type { FeedPost, ProfileDisplay } from "./types";

function cleanCommentQuote(value: unknown) {
  const quote =
    value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  if (!quote) return undefined;
  const authorName = cleanText(quote.authorName, 120);
  const text = cleanText(quote.text, 280);
  if (!authorName || !text) return undefined;
  return {
    authorName,
    text,
    sourceId: cleanText(quote.sourceId, 120) || undefined,
    createdAt: new Date(),
  };
}

export async function createFeedPost(input: {
  text: string;
  authorId: string;
  spotifyUrl?: string;
  authorName?: string;
  authorPhoto?: string;
  authorBadge?: string;
  authorBadges?: string[];
  authorRole?: string;
  authorIsAdmin?: boolean;
  imageUrl?: string;
  gifUrl?: string;
  poll?: unknown;
  request?: Request;
  communityId?: string;
  quotePostId?: string;
}) {
  assertSafeBody(input.request, input);

  const text = cleanText(input.text);
  const requestedAuthorId = cleanText(input.authorId);
  const auth = await requireApprovedUser(input.request, requestedAuthorId || undefined);
  const authorId = auth.uid;
  const rawCommunityId = cleanText(input.communityId, 120);
  const communityId = rawCommunityId
    ? normalizeCommunityId(rawCommunityId) || undefined
    : undefined;
  if (rawCommunityId && !communityId) {
    throw new ApiError("Gecersiz topluluk parametresi.", 400);
  }
  const mentionUsernames = extractMentionUsernames(text);
  let trustedProfile: ProfileDisplay | null = null;
  let db: Db | null = null;
  if (hasMongoConfig()) {
    db = await getMongoDb();
    trustedProfile = await db
      .collection<ProfileDisplay>("profiles")
      .findOne({ uid: authorId }, { projection: AUTHOR_PROFILE_PROJECTION });
    if (trustedProfile?.isBanned) {
      throw new ApiError("Hesabın banlı olduğu için paylaşım yapamazsın.", 403);
    }

    if (communityId) {
      const community = await db.collection("communities").findOne({ id: communityId });
      if (!community) {
        throw new ApiError("Topluluk bulunamadı.", 404);
      }
      const member = await db
        .collection("community_members")
        .findOne({ communityId, uid: authorId });
      const isCreator = community.creatorId === authorId;
      const adminActor = await isAdminAuth(auth);
      if (!member && !isCreator && !adminActor) {
        throw new ApiError(
          "Topluluk üyesi olmadan bu feed'de paylaşım yapamazsınız.",
          403,
        );
      }
    }
  }
  const adminActor = await isAdminAuth(auth);
  const authorName =
    cleanText(trustedProfile?.displayName, 80) ||
    cleanText(input.authorName, 80) ||
    auth.email.split("@")[0] ||
    "Meydan uyesi";
  const authorUsername = cleanText(trustedProfile?.username, 24) || undefined;
  const authorPhoto =
    cleanText(trustedProfile?.photoURL, 600) || cleanText(input.authorPhoto);
  const trustedBadges = getProfileBadges(
    trustedProfile ?? {
      uid: authorId,
      email: auth.email,
      role: adminActor ? "admin" : undefined,
      isAdmin: adminActor,
    },
  );
  const authorBadge = trustedBadges[0] || undefined;
  const authorBadges = trustedBadges;
  const authorRole = adminActor ? "admin" : cleanText(trustedProfile?.role, 40);
  const authorIsAdmin = adminActor;
  const imageUrl = cleanImageUrl(input.imageUrl) || cleanGifUrl(input.gifUrl);
  const poll = cleanPoll(input.poll);
  const quotePostId = cleanText(input.quotePostId, 120);
  const spotifyPlaylist =
    getSpotifyPlaylist(input.spotifyUrl) ?? getSpotifyPlaylist(text);

  if (!text && !spotifyPlaylist && !imageUrl && !poll && !quotePostId) {
    throw new ApiError("Metin, gorsel, Spotify linki veya anket gerekli.");
  }
  if (input.spotifyUrl && !spotifyPlaylist) {
    throw new ApiError("Gecerli bir Spotify playlist veya sarki linki gerekli.");
  }

  // Feed ve topluluk postu yayına alınmadan önce metin + anket alanları
  // Web AI güvenlik modelinden geçer.
  const safetyDecision = await evaluateContentSafetyWithModel({
    scope: communityId ? "community-post" : "feed-post",
    actorId: authorId,
    textParts: [
      { label: "Paylaşım metni", text },
      { label: "Anket sorusu", text: poll?.question },
      ...(poll?.options ?? []).map((option) => ({
        label: "Anket seçeneği",
        text: option.text,
      })),
    ],
  });
  if (!safetyDecision.ok) {
    if (safetyDecision.action === "ban" && db) {
      await applyContentSafetyBan({
        db,
        actorId: authorId,
        decision: safetyDecision,
        scope: communityId ? "community-post" : "feed-post",
        request: input.request,
      });
    }
    throw new ApiError(
      safetyDecision.message,
      safetyDecision.action === "ban" ? 403 : 400,
    );
  }

  assertRateLimit(input.request, `feed:post:${authorId}`, 8);
  assertContentBotGuard({
    request: input.request,
    scope: "feed-post",
    actor: authorId,
    text,
    gifUrl: imageUrl,
    limit: 2,
  });
  const mentions = db ? await resolveFeedMentions(db, mentionUsernames) : [];
  let quote: FeedPost["quote"];
  if (quotePostId) {
    const quotedPost = hasMongoConfig()
      ? ObjectId.isValid(quotePostId)
        ? await (db ?? (await getMongoDb())).collection<FeedPost>("feed_posts").findOne(
            { _id: new ObjectId(quotePostId) },
            {
              projection: {
                authorId: 1,
                authorName: 1,
                text: 1,
                imageUrl: 1,
                createdAt: 1,
              },
            },
          )
        : null
      : localPosts.find((item) => item.id === quotePostId);
    if (!quotedPost) {
      throw new ApiError("Alıntılanan paylaşım bulunamadı.", 404);
    }
    quote = {
      postId:
        quotedPost._id?.toString() ??
        quotedPost.id ??
        `${quotedPost.authorId}:${quotedPost.createdAt.getTime()}`,
      authorId: quotedPost.authorId,
      authorName: cleanText(quotedPost.authorName, 80) || "Meydan",
      text: cleanText(quotedPost.text, 180) || undefined,
      imageUrl: cleanImageUrl(quotedPost.imageUrl) || undefined,
      createdAt: quotedPost.createdAt,
    };
  }

  const post: FeedPost = {
    id: crypto.randomUUID(),
    authorId,
    authorName,
    authorUsername,
    authorPhoto: authorPhoto || undefined,
    authorBadge: authorBadge || undefined,
    authorBadges,
    authorRole: authorRole || undefined,
    authorIsAdmin,
    text,
    mentions,
    imageUrl: imageUrl || undefined,
    spotifyPlaylist: spotifyPlaylist ?? undefined,
    poll,
    quote,
    createdAt: new Date(),
    likes: [],
    supportTotal: 0,
    supportCount: 0,
    replies: 0,
    comments: [],
    communityId,
  };
  if (!communityId) {
    delete post.communityId;
  }

  if (!hasMongoConfig()) {
    localPosts.unshift(post);
    if (localPosts.length > MAX_LOCAL_POSTS) {
      localPosts.splice(MAX_LOCAL_POSTS);
    }
    const serialized = serializeFeedPost(post);
    emitFeedEvent({ type: "feed:post-created", post: serialized });
    return { configured: false, post: serialized };
  }

  const mongoDb = db ?? (await getMongoDb());
  const result = await mongoDb.collection<FeedPost>("feed_posts").insertOne(post);
  const serialized = serializeFeedPost({ ...post, _id: result.insertedId });
  await deleteCacheByPrefix("feed:");
  await deleteCacheByPrefix(`creator:${authorId}:`);
  await notifyFeedMentions({
    mentions,
    actorId: authorId,
    actorName: authorName,
    postId: result.insertedId.toString(),
    context: "post",
  });
  emitFeedEvent({ type: "feed:post-created", post: serialized });
  return { configured: true, post: serialized };
}

export async function updateFeedPost(input: {
  id?: string;
  userId?: string;
  action?: string;
  reaction?: string;
  commentId?: string;
  parentCommentId?: string;
  text?: string;
  quote?: Record<string, unknown> | null;
  gifUrl?: string;
  authorName?: string;
  authorPhoto?: string;
  request?: Request;
}) {
  assertSafeBody(input.request, input);

  const id = cleanText(input.id);
  const requestedUserId = cleanText(input.userId);
  const auth = await requireApprovedUser(input.request, requestedUserId || undefined);
  const userId = auth.uid;
  const action = cleanText(input.action);
  const reaction = cleanText(input.reaction);
  const commentId = cleanText(input.commentId, 120);
  const parentCommentId = cleanText(input.parentCommentId, 120);
  const commentText = cleanText(input.text);
  const commentQuote = cleanCommentQuote(input.quote);
  const commentGifUrl = cleanGifUrl(input.gifUrl);
  const authorName = cleanText(input.authorName);
  const authorPhoto = cleanText(input.authorPhoto);

  if (!id) throw new ApiError("Post gerekli.");
  assertRateLimit(input.request, `feed:patch:${userId}`, 60);

  const isComment = action === "comment";
  const isCommentReply = action === "comment-reply";
  const isCommentLike = action === "comment-like";
  if (!isComment && !isCommentReply && !isCommentLike && reaction !== "like") {
    throw new ApiError("Gecersiz reaksiyon.");
  }
  if (isComment && (!authorName || (!commentText && !commentGifUrl))) {
    throw new ApiError("Yorum icin metin veya GIF gerekli.");
  }
  if (
    isCommentReply &&
    (!parentCommentId || !authorName || (!commentText && !commentGifUrl))
  ) {
    throw new ApiError("Yoruma cevap icin metin veya GIF gerekli.");
  }
  if (isCommentLike && (!commentId || reaction !== "like")) {
    throw new ApiError("Gecersiz yorum reaksiyonu.");
  }
  if (isComment || isCommentReply) {
    assertRateLimit(input.request, `feed:comment:${userId}`, 18);
    assertContentBotGuard({
      request: input.request,
      scope: isComment
        ? `feed-comment:${id}`
        : `feed-comment-reply:${id}:${parentCommentId}`,
      actor: userId,
      text: commentText,
      gifUrl: commentGifUrl,
      limit: 2,
    });
  }
  const mentionUsernames =
    isComment || isCommentReply ? extractMentionUsernames(commentText) : [];

  let dbForSafety: Db | null = null;
  if ((isComment || isCommentReply) && hasMongoConfig()) {
    dbForSafety = await getMongoDb();
    const commenterProfile = await dbForSafety
      .collection<ProfileDisplay>("profiles")
      .findOne({ uid: userId }, { projection: { isBanned: 1 } });
    if (commenterProfile?.isBanned) {
      throw new ApiError("Hesabın banlı olduğu için yorum yapamazsın.", 403);
    }
  }
  if (isComment || isCommentReply) {
    // Yorum ve yorum yanıtları da postlarla aynı Web AI güvenlik kapısından geçer.
    const safetyDecision = await evaluateContentSafetyWithModel({
      scope: isComment ? "feed-comment" : "feed-comment-reply",
      actorId: userId,
      textParts: [
        {
          label: isComment ? "Feed yorumu" : "Feed yorum yanıtı",
          text: commentText,
        },
      ],
    });
    if (!safetyDecision.ok) {
      if (safetyDecision.action === "ban" && dbForSafety) {
        await applyContentSafetyBan({
          db: dbForSafety,
          actorId: userId,
          decision: safetyDecision,
          scope: isComment ? "feed-comment" : "feed-comment-reply",
          request: input.request,
        });
      }
      throw new ApiError(
        safetyDecision.message,
        safetyDecision.action === "ban" ? 403 : 400,
      );
    }
  }

  if (!hasMongoConfig()) {
    const post = localPosts.find(
      (item) => (item.id ?? `${item.authorId}:${item.createdAt.getTime()}`) === id,
    );
    if (!post) throw new ApiError("Post bulunamadi.", 404);

    if (isComment) {
      post.comments = [
        ...(post.comments ?? []),
        {
          id: crypto.randomUUID(),
          authorId: userId,
          authorName,
          authorPhoto: authorPhoto || undefined,
          text: commentText,
          quote: commentQuote,
          mentions: [],
          gifUrl: commentGifUrl || undefined,
          spotifyPlaylist: getSpotifyPlaylist(commentText) ?? undefined,
          likes: [],
          replies: [],
          createdAt: new Date(),
        },
      ];
      post.replies = countPostReplies(post.comments);
    } else if (isCommentReply) {
      const targetComment = (post.comments ?? []).find(
        (comment) => comment.id === parentCommentId,
      );
      if (!targetComment) throw new ApiError("Yorum bulunamadi.", 404);
      targetComment.replies = [
        ...(targetComment.replies ?? []),
        {
          id: crypto.randomUUID(),
          authorId: userId,
          authorName,
          authorPhoto: authorPhoto || undefined,
          text: commentText,
          mentions: [],
          gifUrl: commentGifUrl || undefined,
          spotifyPlaylist: getSpotifyPlaylist(commentText) ?? undefined,
          likes: [],
          createdAt: new Date(),
        },
      ];
      post.replies = countPostReplies(post.comments);
    } else if (isCommentLike) {
      const targetComment = parentCommentId
        ? (post.comments ?? [])
            .find((comment) => comment.id === parentCommentId)
            ?.replies?.find((reply) => reply.id === commentId)
        : (post.comments ?? []).find((comment) => comment.id === commentId);
      if (!targetComment) throw new ApiError("Yorum bulunamadi.", 404);
      const likes = targetComment.likes ?? [];
      const alreadyReacted = likes.includes(userId);
      targetComment.likes = alreadyReacted
        ? likes.filter((item) => item !== userId)
        : [...likes, userId];
    } else {
      const alreadyReacted = post.likes.includes(userId);
      post.likes = post.likes.filter((item) => item !== userId);
      if (!alreadyReacted) post.likes.push(userId);
    }

    const serialized = serializeFeedPost(post, userId);
    emitFeedEvent({
      type: "feed:post-updated",
      post: serializeFeedPost(post, "", true),
    });
    return { configured: false, post: serialized };
  }

  if (!ObjectId.isValid(id)) throw new ApiError("Gecersiz post id.");
  const db = dbForSafety ?? (await getMongoDb());
  const collection = db.collection<FeedPost>("feed_posts");
  const mentions =
    isComment || isCommentReply ? await resolveFeedMentions(db, mentionUsernames) : [];
  let mentionContext: "comment" | "reply" | "" = "";
  let createdCommentId = "";
  let createdReplyId = "";

  if (isComment) {
    createdCommentId = crypto.randomUUID();
    await collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $push: {
          comments: {
            id: createdCommentId,
            authorId: userId,
            authorName,
            authorPhoto: authorPhoto || undefined,
            text: commentText,
            quote: commentQuote,
            mentions,
            gifUrl: commentGifUrl || undefined,
            spotifyPlaylist: getSpotifyPlaylist(commentText) ?? undefined,
            likes: [],
            replies: [],
            createdAt: new Date(),
          },
        },
        $inc: { replies: 1 },
      },
    );
    mentionContext = "comment";
  } else if (isCommentReply) {
    createdReplyId = crypto.randomUUID();
    const result = await collection.updateOne(
      { _id: new ObjectId(id), "comments.id": parentCommentId },
      {
        $push: {
          "comments.$.replies": {
            id: createdReplyId,
            authorId: userId,
            authorName,
            authorPhoto: authorPhoto || undefined,
            text: commentText,
            quote: commentQuote,
            mentions,
            gifUrl: commentGifUrl || undefined,
            spotifyPlaylist: getSpotifyPlaylist(commentText) ?? undefined,
            likes: [],
            createdAt: new Date(),
          },
        },
        $inc: { replies: 1 },
      } as any,
    );
    if (!result.matchedCount) throw new ApiError("Yorum bulunamadi.", 404);
    mentionContext = "reply";
  } else if (isCommentLike) {
    if (parentCommentId) {
      const existingPost = await collection.findOne(
        { _id: new ObjectId(id), "comments.id": parentCommentId },
        { projection: { "comments.$": 1 } },
      );
      const existingReply = existingPost?.comments?.[0]?.replies?.find(
        (reply) => reply.id === commentId,
      );
      if (!existingReply) throw new ApiError("Yorum bulunamadi.", 404);
      const alreadyReacted = existingReply.likes?.includes(userId);
      await collection.updateOne(
        { _id: new ObjectId(id) },
        {
          $pull: {
            "comments.$[comment].replies.$[reply].likes": userId,
          },
        } as any,
        {
          arrayFilters: [{ "comment.id": parentCommentId }, { "reply.id": commentId }],
        },
      );
      if (!alreadyReacted) {
        await collection.updateOne(
          { _id: new ObjectId(id) },
          {
            $addToSet: {
              "comments.$[comment].replies.$[reply].likes": userId,
            },
          } as any,
          {
            arrayFilters: [
              { "comment.id": parentCommentId },
              { "reply.id": commentId },
            ],
          },
        );
      }
    } else {
      const existingPost = await collection.findOne(
        { _id: new ObjectId(id), "comments.id": commentId },
        { projection: { "comments.$": 1 } },
      );
      const existingComment = existingPost?.comments?.[0];
      if (!existingComment) throw new ApiError("Yorum bulunamadi.", 404);
      const alreadyReacted = existingComment.likes?.includes(userId);
      await collection.updateOne({ _id: new ObjectId(id), "comments.id": commentId }, {
        $pull: { "comments.$.likes": userId },
      } as any);
      if (!alreadyReacted) {
        await collection.updateOne(
          { _id: new ObjectId(id), "comments.id": commentId },
          {
            $addToSet: { "comments.$.likes": userId },
          } as any,
        );
      }
    }
  } else {
    const existingPost = await collection.findOne({ _id: new ObjectId(id) });
    const alreadyReacted = existingPost?.likes?.includes(userId);

    await collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $pull: { likes: userId },
      },
    );
    if (!alreadyReacted) {
      await collection.updateOne(
        { _id: new ObjectId(id) },
        {
          $addToSet: { likes: userId },
        },
      );
      if (existingPost?.authorId && existingPost.authorId !== userId) {
        const likerProfile = await db
          .collection<ProfileDisplay>("profiles")
          .findOne(
            { uid: userId },
            { projection: { displayName: 1, username: 1 } },
          );
        const likerName =
          cleanText(likerProfile?.displayName, 80) ||
          cleanText(likerProfile?.username, 24) ||
          cleanText(authorName, 80) ||
          auth.email.split("@")[0] ||
          "Bir kullanıcı";
        await createNotification({
          userId: existingPost.authorId,
          type: "feed.like",
          title: "Gönderin beğenildi",
          body: `${likerName} gönderini beğendi.`,
          href: `/feed/${id}`,
          metadata: {
            actorId: userId,
            postId: id,
            action: "like",
          },
        });
      }
    }
  }

  const post = await collection.findOne({ _id: new ObjectId(id) });
  if (!post) throw new ApiError("Post bulunamadi.", 404);

  const serialized = await serializeMongoFeedPost(db, post, userId);
  await Promise.all([
    deleteCacheByPrefix("feed:"),
    deleteCacheByPrefix(`creator:${post.authorId}:`),
  ]);
  if (mentionContext) {
    await notifyFeedMentions({
      mentions,
      actorId: userId,
      actorName: authorName,
      postId: id,
      context: mentionContext,
      commentId: mentionContext === "comment" ? createdCommentId : parentCommentId,
      replyId: mentionContext === "reply" ? createdReplyId : undefined,
    });
  }
  emitFeedEvent({
    type: "feed:post-updated",
    post: await serializeMongoFeedPost(db, post, "", true),
  });
  return { configured: true, post: serialized };
}
