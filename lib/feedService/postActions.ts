import { ObjectId } from "mongodb";
import { isAdminAuth } from "../admin/adminAuth";
import { writeAuditLog } from "../admin/auditLog";
import { deleteCacheByPrefix } from "../cache/redis";
import { writeAnalyticsEvent } from "../db/aiDatabase";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { verifyAuthToken } from "../server/serverAuth";
import { requireApprovedUser } from "./auth";
import { emitFeedEvent } from "./feedRealtime";
import { getFollowKey, getFollowingIds } from "./following";
import { serializeFeedPost, serializeMongoFeedPost } from "./serialize";
import { createNotification } from "../util/notifications";
import {
  ApiError,
  MAX_LOCAL_FOLLOWS,
  assertRateLimit,
  assertSafeBody,
  cleanText,
  countPostReplies,
  localFollows,
  localPosts,
} from "./shared";
import type { FeedPost } from "./types";

export async function voteFeedPoll(input: {
  id?: string;
  userId?: string;
  optionId?: string;
  request?: Request;
}) {
  assertSafeBody(input.request, input);

  const id = cleanText(input.id);
  const requestedUserId = cleanText(input.userId);
  const auth = await requireApprovedUser(
    input.request,
    requestedUserId || undefined,
  );
  const userId = auth.uid;
  const optionId = cleanText(input.optionId, 80);
  if (!id || !optionId) {
    throw new ApiError("Anket ve secenek gerekli.");
  }
  assertRateLimit(input.request, `feed:poll:${userId}`, 80);

  if (!hasMongoConfig()) {
    const post = localPosts.find(
      (item) => (item.id ?? `${item.authorId}:${item.createdAt.getTime()}`) === id,
    );
    if (!post?.poll) throw new ApiError("Anket bulunamadi.", 404);
    const targetOption = post.poll.options.find((option) => option.id === optionId);
    if (!targetOption) throw new ApiError("Gecersiz anket secenegi.");

    // Her kullanicinin ankette tek oyu olur; yeni oy eski secenekten temizlenir.
    post.poll.options = post.poll.options.map((option) => {
      const votes = option.votes.filter((item) => item !== userId);
      return {
        ...option,
        votes: option.id === targetOption.id ? [...votes, userId] : votes,
      };
    });

    const followingIds = Array.from(localFollows)
      .filter((key) => key.startsWith(`${userId}:`))
      .map((key) => key.split(":")[1])
      .filter(Boolean);
    const serialized = serializeFeedPost(post, userId, true, new Set(followingIds));
    emitFeedEvent({ type: "feed:post-updated", post: serializeFeedPost(post) });
    return { configured: false, post: serialized };
  }

  if (!ObjectId.isValid(id)) throw new ApiError("Gecersiz post id.");
  const db = await getMongoDb();
  const collection = db.collection<FeedPost>("feed_posts");
  const objectId = new ObjectId(id);
  const post = await collection.findOne({ _id: objectId }, { projection: { poll: 1 } });
  if (!post?.poll) throw new ApiError("Anket bulunamadi.", 404);
  if (!post.poll.options.some((option) => option.id === optionId)) {
    throw new ApiError("Gecersiz anket secenegi.");
  }

  // Mongo tarafinda da tek oy kuralini atomik iki adimla koruyoruz:
  // once kullanicinin tum seceneklerdeki oyunu temizle, sonra hedef secenege ekle.
  await collection.updateOne({ _id: objectId }, {
    $pull: { "poll.options.$[].votes": userId },
  } as any);
  await collection.updateOne({ _id: objectId, "poll.options.id": optionId }, {
    $addToSet: { "poll.options.$.votes": userId },
    $set: { updatedAt: new Date() },
  } as any);

  const nextPost = await collection.findOne({ _id: objectId });
  if (!nextPost) throw new ApiError("Post bulunamadi.", 404);
  const followingSet = new Set(await getFollowingIds(db, userId));
  const serialized = await serializeMongoFeedPost(
    db,
    nextPost,
    userId,
    true,
    followingSet,
  );
  await deleteCacheByPrefix("feed:");
  emitFeedEvent({
    type: "feed:post-updated",
    post: await serializeMongoFeedPost(db, nextPost, "", false),
  });
  return { configured: true, post: serialized };
}

export async function getFollowState({
  viewerId,
  targetId,
}: {
  viewerId?: string | null;
  targetId?: string | null;
}) {
  const safeViewerId = cleanText(viewerId, 160);
  const safeTargetId = cleanText(targetId, 160);
  if (!safeTargetId) throw new ApiError("Hedef kullanici gerekli.");

  if (!hasMongoConfig()) {
    const following = Boolean(
      safeViewerId && localFollows.has(getFollowKey(safeViewerId, safeTargetId)),
    );
    return {
      configured: false,
      following,
      followersCount: Array.from(localFollows).filter((key) =>
        key.endsWith(`:${safeTargetId}`),
      ).length,
      followingCount: Array.from(localFollows).filter((key) =>
        key.startsWith(`${safeTargetId}:`),
      ).length,
    };
  }

  const db = await getMongoDb();
  const follows = db.collection("user_follows");
  const [following, followersCount, followingCount] = await Promise.all([
    safeViewerId
      ? follows.findOne({ followerId: safeViewerId, followingId: safeTargetId })
      : null,
    follows.countDocuments({ followingId: safeTargetId }),
    follows.countDocuments({ followerId: safeTargetId }),
  ]);

  return {
    configured: true,
    following: Boolean(following),
    followersCount,
    followingCount,
  };
}

export async function setFollowState(input: {
  followerId?: string;
  followingId?: string;
  action?: string;
  request?: Request;
}) {
  assertSafeBody(input.request, input);

  const followerId = cleanText(input.followerId, 160);
  const followingId = cleanText(input.followingId, 160);
  const action = cleanText(input.action, 24);
  await requireApprovedUser(input.request, followerId || undefined);
  if (!followerId || !followingId) throw new ApiError("Takip icin kullanici gerekli.");
  if (followerId === followingId) throw new ApiError("Kendini takip edemezsin.");
  if (action !== "follow" && action !== "unfollow") {
    throw new ApiError("Gecersiz takip islemi.");
  }
  assertRateLimit(input.request, `follow:${followerId}`, 60);

  if (!hasMongoConfig()) {
    const key = getFollowKey(followerId, followingId);
    if (action === "follow") {
      localFollows.add(key);
      if (localFollows.size > MAX_LOCAL_FOLLOWS) {
        const oldestFollow = localFollows.values().next().value;
        if (oldestFollow) localFollows.delete(oldestFollow);
      }
    }
    if (action === "unfollow") localFollows.delete(key);
    return getFollowState({ viewerId: followerId, targetId: followingId });
  }

  const db = await getMongoDb();
  const follows = db.collection("user_follows");
  if (action === "follow") {
    await follows.updateOne(
      { followerId, followingId },
      {
        $setOnInsert: {
          followerId,
          followingId,
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );
  } else {
    await follows.deleteOne({ followerId, followingId });
  }

  await Promise.all([
    deleteCacheByPrefix("feed:"),
    deleteCacheByPrefix(`follows:following:${followerId}:`),
  ]);
  return getFollowState({ viewerId: followerId, targetId: followingId });
}

export async function supportFeedPost(input: {
  id?: string;
  userId?: string;
  senderName?: string;
  amount?: number;
  isAnonymous?: boolean;
  message?: string;
  request?: Request;
}) {
  assertSafeBody(input.request, input);

  const id = cleanText(input.id);
  const requestedUserId = cleanText(input.userId);
  const auth = await requireApprovedUser(
    input.request,
    requestedUserId || undefined,
  );
  const userId = auth.uid;
  const senderName = cleanText(input.senderName, 80) || "Meydan uyesi";
  const amount = Math.floor(Number(input.amount ?? 0));
  const isAnonymous = input.isAnonymous === true;
  const message = cleanText(input.message, 120);
  const supportCreatedAt = new Date();

  if (!id || !userId) throw new ApiError("Post ve kullanici gerekli.");
  if (!Number.isFinite(amount) || amount < 1 || amount > 500) {
    throw new ApiError("1 ile 500 Fire arasinda destek gonderebilirsin.");
  }
  assertRateLimit(input.request, `feed:support:${userId}`, 20);

  if (!hasMongoConfig()) {
    const post = localPosts.find(
      (item) => (item.id ?? `${item.authorId}:${item.createdAt.getTime()}`) === id,
    );
    if (!post) throw new ApiError("Post bulunamadi.", 404);
    if (post.authorId === userId)
      throw new ApiError("Kendi postuna destek gonderemezsin.");

    post.supportTotal = (post.supportTotal ?? 0) + amount;
    post.supportCount = (post.supportCount ?? 0) + 1;
    const serialized = serializeFeedPost(post, userId);
    emitFeedEvent({ type: "feed:post-updated", post: serializeFeedPost(post) });
    return { configured: false, post: serialized };
  }

  if (!ObjectId.isValid(id)) throw new ApiError("Gecersiz post id.");
  const db = await getMongoDb();
  const posts = db.collection<FeedPost>("feed_posts");
  const profiles = db.collection<{
    uid: string;
    displayName?: string;
    fireBalance?: number;
    tokenBalance?: number;
    supportBalance?: number;
    createdAt: Date;
    updatedAt: Date;
  }>("profiles");
  const post = await posts.findOne({ _id: new ObjectId(id) });
  if (!post) throw new ApiError("Post bulunamadi.", 404);
  if (post.authorId === userId)
    throw new ApiError("Kendi postuna destek gonderemezsin.");

  const donorUpdate = await profiles.updateOne(
    { uid: userId, fireBalance: { $gte: amount } },
    {
      $inc: { fireBalance: -amount },
      $set: { updatedAt: new Date() },
    },
  );
  if (donorUpdate.matchedCount === 0) {
    throw new ApiError("Yetersiz Fire bakiyesi.");
  }

  await profiles.updateOne(
    { uid: post.authorId },
    {
      $inc: { supportBalance: amount, fireBalance: amount },
      $set: { displayName: post.authorName, updatedAt: new Date() },
      $setOnInsert: { uid: post.authorId, createdAt: new Date() },
    },
    { upsert: true },
  );
  await db.collection("support_events").insertOne({
    creator_id: post.authorId,
    supporter_user_id: isAnonymous ? null : userId,
    supporter_name: isAnonymous ? "Anonim" : senderName,
    amount_fire: amount,
    is_anonymous: isAnonymous,
    message: message || null,
    created_at: supportCreatedAt,
    postId: id,
    postAuthorId: post.authorId,
    postAuthorName: post.authorName,
    senderId: isAnonymous ? null : userId,
    senderName: isAnonymous ? "Anonim" : senderName,
    amount,
    createdAt: supportCreatedAt,
  });
  void writeAnalyticsEvent({
    event: "fire.support_sent",
    actorId: userId,
    targetId: post.authorId,
    source: "feed",
    metadata: { postId: id, amount },
  }).catch(() => null);
  await posts.updateOne(
    { _id: new ObjectId(id) },
    {
      $inc: { supportTotal: amount, supportCount: 1 },
      $set: { updatedAt: new Date() },
    },
  );
  await Promise.allSettled([
    createNotification({
      userId: post.authorId,
      type: "feed.fire.received",
      title: "Gönderine Fire geldi",
      body: `${isAnonymous ? "Anonim biri" : senderName} gönderine ${amount} Fire bıraktı.`,
      href: `/feed/${id}`,
      metadata: {
        actorId: isAnonymous ? null : userId,
        postId: id,
        amount,
        isAnonymous,
      },
    }),
    createNotification({
      userId,
      type: "feed.fire.sent",
      title: `${amount} Fire gönderdin`,
      body: `${isAnonymous ? "Anonim olarak" : senderName} ${post.authorName} adlı kullanıcının gönderisine ${amount} Fire gönderdi.`,
      href: `/feed/${id}`,
      metadata: {
        receiverId: post.authorId,
        postId: id,
        amount,
        isAnonymous,
      },
    }),
  ]);

  const nextPost = await posts.findOne({ _id: new ObjectId(id) });
  if (!nextPost) throw new ApiError("Post bulunamadi.", 404);
  const serialized = await serializeMongoFeedPost(db, nextPost, userId);
  await Promise.all([
    deleteCacheByPrefix("feed:"),
    deleteCacheByPrefix(`creator:${post.authorId}:`),
    deleteCacheByPrefix(`profiles:uid:${post.authorId}`),
    deleteCacheByPrefix(`profiles:uid:${userId}`),
    deleteCacheByPrefix(`profiles:v2:uid:${post.authorId}`),
    deleteCacheByPrefix(`profiles:v2:uid:${userId}`),
    deleteCacheByPrefix(`profiles:v3:uid:${post.authorId}`),
    deleteCacheByPrefix(`profiles:v3:uid:${userId}`),
    deleteCacheByPrefix("follows:"),
  ]);
  emitFeedEvent({
    type: "feed:post-updated",
    post: await serializeMongoFeedPost(db, nextPost, "", false),
  });
  return { configured: true, post: serialized };
}

export async function deleteFeedPost({
  id,
  request,
}: {
  id?: string | null;
  request?: Request;
}) {
  if (!id) throw new ApiError("Post id gerekli.");
  if (!request) {
    throw new ApiError("Oturum tokeni gerekli.", 401);
  }
  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    throw new ApiError(auth.error, auth.status);
  }
  const isAdmin = await isAdminAuth(auth);

  if (!hasMongoConfig()) {
    const index = localPosts.findIndex(
      (post) => (post.id ?? `${post.authorId}:${post.createdAt.getTime()}`) === id,
    );
    if (index < 0) throw new ApiError("Post bulunamadi.", 404);
    if (!isAdmin && localPosts[index].authorId !== auth.uid) {
      throw new ApiError("Bu postu sadece sahibi veya admin silebilir.", 403);
    }
    localPosts.splice(index, 1);
    await writeAuditLog({
      action: "feed.post_delete",
      status: "success",
      actorId: auth.uid,
      targetId: id,
      request,
      metadata: { local: true, admin: isAdmin },
    });
    emitFeedEvent({ type: "feed:post-deleted", id });
    return { configured: false, ok: true };
  }

  if (!ObjectId.isValid(id)) throw new ApiError("Gecersiz post id.");
  const db = await getMongoDb();
  const post = await db
    .collection<FeedPost>("feed_posts")
    .findOne({ _id: new ObjectId(id) });
  if (!post) throw new ApiError("Post bulunamadi.", 404);

  let isCommunityCreator = false;
  if (post.communityId) {
    const community = await db
      .collection("communities")
      .findOne({ id: post.communityId });
    if (community && community.creatorId === auth.uid) {
      isCommunityCreator = true;
    }
  }

  if (!isAdmin && post.authorId !== auth.uid && !isCommunityCreator) {
    throw new ApiError(
      "Bu postu sadece sahibi, topluluk sahibi veya admin silebilir.",
      403,
    );
  }
  await db.collection<FeedPost>("feed_posts").deleteOne({ _id: new ObjectId(id) });
  await writeAuditLog({
    action: "feed.post_delete",
    status: "success",
    actorId: auth.uid,
    targetId: id,
    request,
    metadata: { authorId: post.authorId, admin: isAdmin },
  });
  await deleteCacheByPrefix("feed:");
  await deleteCacheByPrefix(`creator:${post.authorId}:`);
  emitFeedEvent({ type: "feed:post-deleted", id });
  return { configured: true, ok: true };
}

export async function deleteFeedComment({
  id,
  commentId,
  replyId,
  request,
}: {
  id?: string | null;
  commentId?: string | null;
  replyId?: string | null;
  request?: Request;
}) {
  const safeId = cleanText(id);
  const safeCommentId = cleanText(commentId, 120);
  const safeReplyId = cleanText(replyId, 120);
  if (!safeId || !safeCommentId) throw new ApiError("Post ve yorum gerekli.");
  if (!request) throw new ApiError("Oturum tokeni gerekli.", 401);
  const auth = await verifyAuthToken(request);
  if (!auth.ok) throw new ApiError(auth.error, auth.status);
  const isAdmin = await isAdminAuth(auth);

  if (!hasMongoConfig()) {
    const post = localPosts.find(
      (item) => (item.id ?? `${item.authorId}:${item.createdAt.getTime()}`) === safeId,
    );
    if (!post) throw new ApiError("Post bulunamadi.", 404);
    if (!isAdmin && post.authorId !== auth.uid) {
      throw new ApiError("Yorumu sadece post sahibi veya admin silebilir.", 403);
    }
    const targetComment = (post.comments ?? []).find(
      (comment) => comment.id === safeCommentId,
    );
    if (!targetComment) throw new ApiError("Yorum bulunamadi.", 404);
    if (safeReplyId) {
      const before = targetComment.replies?.length ?? 0;
      targetComment.replies = (targetComment.replies ?? []).filter(
        (reply) => reply.id !== safeReplyId,
      );
      if ((targetComment.replies?.length ?? 0) === before) {
        throw new ApiError("Yanit bulunamadi.", 404);
      }
    } else {
      post.comments = (post.comments ?? []).filter(
        (comment) => comment.id !== safeCommentId,
      );
    }
    post.replies = countPostReplies(post.comments);
    await writeAuditLog({
      action: safeReplyId ? "feed.reply_delete" : "feed.comment_delete",
      status: "success",
      actorId: auth.uid,
      targetId: safeId,
      request,
      metadata: {
        commentId: safeCommentId,
        replyId: safeReplyId || undefined,
        local: true,
        admin: isAdmin,
      },
    });
    const serialized = serializeFeedPost(post, auth.uid);
    emitFeedEvent({
      type: "feed:post-updated",
      post: serializeFeedPost(post, "", true),
    });
    return { configured: false, post: serialized };
  }

  if (!ObjectId.isValid(safeId)) throw new ApiError("Gecersiz post id.");
  const db = await getMongoDb();
  const collection = db.collection<FeedPost>("feed_posts");
  const objectId = new ObjectId(safeId);
  const post = await collection.findOne({ _id: objectId });
  if (!post) throw new ApiError("Post bulunamadi.", 404);
  if (!isAdmin && post.authorId !== auth.uid) {
    throw new ApiError("Yorumu sadece post sahibi veya admin silebilir.", 403);
  }
  const targetComment = (post.comments ?? []).find(
    (comment) => comment.id === safeCommentId,
  );
  if (!targetComment) throw new ApiError("Yorum bulunamadi.", 404);

  if (safeReplyId) {
    const replyExists = (targetComment.replies ?? []).some(
      (reply) => reply.id === safeReplyId,
    );
    if (!replyExists) throw new ApiError("Yanit bulunamadi.", 404);
    await collection.updateOne({ _id: objectId, "comments.id": safeCommentId }, {
      $pull: { "comments.$.replies": { id: safeReplyId } },
      $inc: { replies: -1 },
      $set: { updatedAt: new Date() },
    } as any);
  } else {
    const removedCount = 1 + (targetComment.replies?.length ?? 0);
    await collection.updateOne({ _id: objectId }, {
      $pull: { comments: { id: safeCommentId } },
      $inc: { replies: -removedCount },
      $set: { updatedAt: new Date() },
    } as any);
  }

  const nextPost = await collection.findOne({ _id: objectId });
  if (!nextPost) throw new ApiError("Post bulunamadi.", 404);
  await writeAuditLog({
    action: safeReplyId ? "feed.reply_delete" : "feed.comment_delete",
    status: "success",
    actorId: auth.uid,
    targetId: safeId,
    request,
    metadata: {
      commentId: safeCommentId,
      replyId: safeReplyId || undefined,
      authorId: post.authorId,
      admin: isAdmin,
    },
  });
  const serialized = await serializeMongoFeedPost(db, nextPost, auth.uid);
  await Promise.all([
    deleteCacheByPrefix("feed:"),
    deleteCacheByPrefix(`creator:${post.authorId}:`),
  ]);
  emitFeedEvent({
    type: "feed:post-updated",
    post: await serializeMongoFeedPost(db, nextPost, "", true),
  });
  return { configured: true, post: serialized };
}
