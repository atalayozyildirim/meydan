import { ObjectId, type ClientSession } from "mongodb";
import { writeAuditLog } from "../admin/auditLog";
import { deleteCacheByPrefix } from "../cache/redis";
import { getMongoClient, getMongoDb, hasMongoConfig } from "../db/mongodb";
import { emitFeedEvent } from "../feedService/feedRealtime";
import { ApiError, serializeFeedPost, type FeedPost } from "../feedService/feedService";
import { createNotification } from "../util/notifications";
import {
  amountToMinorUnits,
  createStripeTransfer,
  normalizeStripeCurrency,
} from "../payment/stripe";
import { checkRateLimit, getClientIp, rejectSuspiciousRequest } from "../security";
import { cleanPlainText } from "../security/xss";
import { verifyAuthToken } from "../server/serverAuth";

type FireTransactionType = "send" | "withdraw";

export type FireTransaction = {
  senderId: string;
  receiverId: string;
  postId?: string;
  amount: number;
  type: FireTransactionType;
  gatewayTransferId?: string;
  createdAt: Date;
};

type FireProfile = {
  uid: string;
  displayName?: string;
  role?: string;
  fireBalance?: number;
  phoneVerifiedAt?: string;
  influencerApprovedAt?: string;
  stripeConnectAccountId?: string;
  stripeConnect?: {
    payoutsEnabled?: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
};

const MIN_WITHDRAW_FIRE = 50;
const MAX_FIRE_SEND = 500;

function cleanText(value: unknown, maxLength = 160) {
  return cleanPlainText(value, maxLength);
}

function sanitizeAmount(value: unknown) {
  const amount = Math.floor(Number(value ?? 0));
  return Number.isFinite(amount) ? amount : 0;
}

function assertSafeBody(request: Request | undefined, body: Record<string, unknown>) {
  if (!request) return;
  const rejected = rejectSuspiciousRequest(request, body);
  if (!rejected) return;
  throw new ApiError("Istek reddedildi.", rejected.status);
}

function assertRateLimit(request: Request | undefined, key: string, limit: number) {
  if (!request) return;
  const blocked = checkRateLimit({
    key: `${key}:${getClientIp(request)}`,
    limit,
    windowMs: 60_000,
  });
  if (!blocked) return;
  throw new ApiError(
    "Cok hizli fire gonderildi. Biraz bekleyip tekrar dene.",
    blocked.status,
  );
}

async function assertAuthenticatedUser(request: Request | undefined, userId: string) {
  if (!request) {
    throw new ApiError("Bu işlem icin giriş yapmis kullanici gerekli.", 401);
  }
  const auth = await verifyAuthToken(request);
  if (!auth.ok) throw new ApiError(auth.error, auth.status);
  if (auth.uid !== userId) {
    throw new ApiError("Bu işlem farkli kullanici icin yapilamaz.", 403);
  }
  return auth;
}

async function getProfileBalance(userId: string, session?: ClientSession) {
  const db = await getMongoDb();
  const profile = await db
    .collection<FireProfile>("profiles")
    .findOne({ uid: userId }, { session, projection: { fireBalance: 1 } });
  return Math.max(0, Math.floor(profile?.fireBalance ?? 0));
}

async function getInfluencerPayoutProfile(userId: string, session?: ClientSession) {
  const db = await getMongoDb();
  const profile = await db.collection<FireProfile>("profiles").findOne(
    { uid: userId },
    {
      session,
      projection: {
        role: 1,
        phoneVerifiedAt: 1,
        influencerApprovedAt: 1,
        stripeConnectAccountId: 1,
        stripeConnect: 1,
      },
    },
  );

  if (
    profile?.role !== "influencer" ||
    !profile.phoneVerifiedAt ||
    !profile.influencerApprovedAt
  ) {
    throw new ApiError(
      "Fire islemleri icin telefon onayli influencer hesabi gerekli.",
      403,
    );
  }
  if (
    !profile.stripeConnectAccountId ||
    profile.stripeConnect?.payoutsEnabled !== true
  ) {
    throw new ApiError(
      "Fire cekimi icin Stripe hesabi bagli ve payout aktif olmali.",
      403,
    );
  }
  return profile;
}

async function flagSuspiciousFire(input: {
  senderId: string;
  receiverId: string;
  postId: string;
  amount: number;
  request?: Request;
}) {
  const db = await getMongoDb();
  const since = new Date(Date.now() - 10 * 60_000);
  const recentSameReceiver = await db.collection("fire_transactions").countDocuments({
    senderId: input.senderId,
    receiverId: input.receiverId,
    type: "send",
    createdAt: { $gte: since },
  });
  const reasons = [
    input.amount >= 100 ? "large_amount" : "",
    recentSameReceiver >= 5 ? "rapid_same_receiver" : "",
  ].filter(Boolean);

  if (reasons.length === 0) return;

  // Fraud sinyali islemi durdurmaz; admin panelinde incelenmek uzere loglanir.
  await writeAuditLog({
    action: "fire.fraud_signal",
    status: "pending",
    actorId: input.senderId,
    targetId: input.receiverId,
    request: input.request,
    metadata: {
      postId: input.postId,
      amount: input.amount,
      reasons,
      recentSameReceiver,
    },
  });
}

export async function sendFire(input: {
  postId?: string;
  senderId?: string;
  amount?: number;
  isAnonymous?: boolean;
  message?: string;
  request?: Request;
}) {
  assertSafeBody(input.request, input);

  const postId = cleanText(input.postId);
  const senderId = cleanText(input.senderId);
  const amount = sanitizeAmount(input.amount);
  const isAnonymous = input.isAnonymous === true;
  const message = cleanText(input.message, 120);

  if (!postId || !senderId) throw new ApiError("Post ve kullanici gerekli.");
  await assertAuthenticatedUser(input.request, senderId);
  if (!Number.isFinite(amount) || amount < 1 || amount > MAX_FIRE_SEND) {
    throw new ApiError(`1 ile ${MAX_FIRE_SEND} Fire arasinda gonderebilirsin.`);
  }
  assertRateLimit(input.request, `fire:send:${senderId}`, 15);

  if (!hasMongoConfig()) {
    throw new ApiError("Fire sistemi icin MongoDB gerekli.", 503);
  }
  if (!ObjectId.isValid(postId)) throw new ApiError("Gecersiz post id.");

  const client = await getMongoClient();
  const db = await getMongoDb();
  const posts = db.collection<FeedPost>("feed_posts");
  const profiles = db.collection<FireProfile>("profiles");
  const transactions = db.collection<FireTransaction>("fire_transactions");
  const session = client.startSession();

  try {
    let savedPost: FeedPost | null = null;
    let senderBalance = 0;
    let receiverBalance = 0;

    await session.withTransaction(async () => {
      const post = await posts.findOne({ _id: new ObjectId(postId) }, { session });
      if (!post) throw new ApiError("Post bulunamadi.", 404);
      if (post.authorId === senderId)
        throw new ApiError("Kendi postuna fire gonderemezsin.");
      const senderProfile = await profiles.findOne(
        { uid: senderId },
        { session, projection: { displayName: 1 } },
      );
      const supporterName =
        cleanText(senderProfile?.displayName, 80) || cleanText(senderId, 80);
      const supportCreatedAt = new Date();

      // Bakiye kontrolu ve dusme ayni transaction icinde yapilir.
      // Filtrede fireBalance >= amount oldugu icin iki istek ayni anda gelirse fazla dusmez.
      const senderUpdate = await profiles.updateOne(
        { uid: senderId, fireBalance: { $gte: amount } },
        { $inc: { fireBalance: -amount }, $set: { updatedAt: new Date() } },
        { session },
      );
      if (senderUpdate.matchedCount === 0) {
        throw new ApiError("Yetersiz Fire bakiyesi.");
      }

      await profiles.updateOne(
        { uid: post.authorId },
        {
          $inc: { fireBalance: amount },
          $set: { displayName: post.authorName, updatedAt: new Date() },
          $setOnInsert: { uid: post.authorId, createdAt: new Date() },
        },
        { upsert: true, session },
      );

      await transactions.insertOne(
        {
          senderId,
          receiverId: post.authorId,
          postId,
          amount,
          type: "send",
          createdAt: new Date(),
        },
        { session },
      );

      await db.collection("support_events").insertOne(
        {
          creator_id: post.authorId,
          supporter_user_id: isAnonymous ? null : senderId,
          supporter_name: isAnonymous ? "Anonim" : supporterName,
          amount_fire: amount,
          is_anonymous: isAnonymous,
          message: message || null,
          created_at: supportCreatedAt,
          postId,
          postAuthorId: post.authorId,
          postAuthorName: post.authorName,
          senderId: isAnonymous ? null : senderId,
          senderName: isAnonymous ? "Anonim" : supporterName,
          amount,
          source: "feed_fire",
          createdAt: supportCreatedAt,
        },
        { session },
      );

      await posts.updateOne(
        { _id: new ObjectId(postId) },
        {
          $inc: { supportTotal: amount, supportCount: 1 },
          $set: { updatedAt: new Date() },
        },
        { session },
      );

      savedPost = await posts.findOne({ _id: new ObjectId(postId) }, { session });
      senderBalance = await getProfileBalance(senderId, session);
      receiverBalance = await getProfileBalance(post.authorId, session);
    });

    const postAfterTransaction = savedPost as FeedPost | null;
    if (!postAfterTransaction) throw new ApiError("Post bulunamadi.", 404);
    const serialized = serializeFeedPost(postAfterTransaction, senderId);
    emitFeedEvent({
      type: "feed:post-updated",
      post: serializeFeedPost(postAfterTransaction),
    });
    await flagSuspiciousFire({
      senderId,
      receiverId: postAfterTransaction.authorId,
      postId,
      amount,
      request: input.request,
    });
    await createNotification({
      userId: postAfterTransaction.authorId,
      type: "fire.received",
      title: "Postuna Fire geldi",
      body: `${amount} Fire destegi aldın.`,
      href: `/feed/${postId}`,
      metadata: { senderId, postId, amount },
    });
    await writeAuditLog({
      action: "fire.send",
      status: "success",
      actorId: senderId,
      targetId: postId,
      request: input.request,
      metadata: {
        receiverId: postAfterTransaction.authorId,
        amount,
        senderBalance,
        receiverBalance,
      },
    });
    await Promise.all([
      deleteCacheByPrefix("feed:"),
      deleteCacheByPrefix("fire:"),
      deleteCacheByPrefix(`creator:${postAfterTransaction.authorId}:`),
      deleteCacheByPrefix(`monetization:profile:${senderId}`),
      deleteCacheByPrefix(`monetization:v2:profile:${senderId}`),
      deleteCacheByPrefix(`monetization:profile:${postAfterTransaction.authorId}`),
      deleteCacheByPrefix(`monetization:v2:profile:${postAfterTransaction.authorId}`),
      deleteCacheByPrefix(`profiles:uid:${senderId}`),
      deleteCacheByPrefix(`profiles:uid:${postAfterTransaction.authorId}`),
    ]);

    return {
      configured: true,
      ok: true,
      senderBalance,
      receiverBalance,
      transaction: {
        senderId,
        receiverId: postAfterTransaction.authorId,
        postId,
        amount,
        type: "send",
        createdAt: new Date().toISOString(),
      },
      post: serialized,
    };
  } catch (error) {
    await writeAuditLog({
      action: "fire.send",
      status: error instanceof ApiError && error.status < 500 ? "blocked" : "failure",
      actorId: senderId,
      targetId: postId,
      request: input.request,
      metadata: {
        amount,
        reason: error instanceof Error ? error.message : "fire_send_failed",
      },
    });
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function sendDirectFire(input: {
  receiverId?: string;
  senderId?: string;
  amount?: number;
  isAnonymous?: boolean;
  message?: string;
  request?: Request;
}) {
  assertSafeBody(input.request, input);

  const receiverId = cleanText(input.receiverId);
  const senderId = cleanText(input.senderId);
  const amount = sanitizeAmount(input.amount);
  const isAnonymous = input.isAnonymous === true;
  const message = cleanText(input.message, 120);

  if (!receiverId || !senderId) throw new ApiError("Kullanici gerekli.");
  if (receiverId === senderId) throw new ApiError("Kendine Fire gonderemezsin.");
  await assertAuthenticatedUser(input.request, senderId);
  if (!Number.isFinite(amount) || amount < 1 || amount > MAX_FIRE_SEND) {
    throw new ApiError(`1 ile ${MAX_FIRE_SEND} Fire arasinda gonderebilirsin.`);
  }
  assertRateLimit(input.request, `fire:direct:${senderId}`, 15);

  if (!hasMongoConfig()) {
    throw new ApiError("Fire sistemi icin MongoDB gerekli.", 503);
  }

  const client = await getMongoClient();
  const db = await getMongoDb();
  const profiles = db.collection<FireProfile>("profiles");
  const transactions = db.collection<FireTransaction>("fire_transactions");
  const session = client.startSession();

  try {
    let senderBalance = 0;
    let receiverBalance = 0;
    const createdAt = new Date();
    let supporterName = "";

    await session.withTransaction(async () => {
      const receiverProfile = await profiles.findOne(
        { uid: receiverId },
        { session, projection: { uid: 1 } },
      );
      if (!receiverProfile) throw new ApiError("Fire gonderilecek kullanici bulunamadi.");
      const senderProfile = await profiles.findOne(
        { uid: senderId },
        { session, projection: { displayName: 1 } },
      );
      supporterName =
        cleanText(senderProfile?.displayName, 80) || cleanText(senderId, 80);

      const senderUpdate = await profiles.updateOne(
        { uid: senderId, fireBalance: { $gte: amount } },
        { $inc: { fireBalance: -amount }, $set: { updatedAt: createdAt } },
        { session },
      );
      if (senderUpdate.matchedCount === 0) {
        throw new ApiError("Yetersiz Fire bakiyesi.");
      }

      await profiles.updateOne(
        { uid: receiverId },
        { $inc: { fireBalance: amount }, $set: { updatedAt: createdAt } },
        { session },
      );

      await transactions.insertOne(
        {
          senderId,
          receiverId,
          amount,
          type: "send",
          createdAt,
        },
        { session },
      );

      await db.collection("support_events").insertOne(
        {
          creator_id: receiverId,
          supporter_user_id: isAnonymous ? null : senderId,
          supporter_name: isAnonymous ? "Anonim" : supporterName,
          amount_fire: amount,
          is_anonymous: isAnonymous,
          message: message || null,
          created_at: createdAt,
          senderId: isAnonymous ? null : senderId,
          senderName: isAnonymous ? "Anonim" : supporterName,
          receiverId,
          amount,
          source: "direct_fire",
          createdAt,
        },
        { session },
      );

      senderBalance = await getProfileBalance(senderId, session);
      receiverBalance = await getProfileBalance(receiverId, session);
    });

    await flagSuspiciousFire({
      senderId,
      receiverId,
      postId: "direct-match-fire",
      amount,
      request: input.request,
    });
    await createNotification({
      userId: receiverId,
      type: "fire.received",
      title: "Fire geldi",
      body: `${amount} Fire aldın.`,
      href: `/users/${senderId}`,
      metadata: { senderId, amount, source: "match" },
    });
    await writeAuditLog({
      action: "fire.send",
      status: "success",
      actorId: senderId,
      targetId: receiverId,
      request: input.request,
      metadata: {
        amount,
        source: "match",
        senderBalance,
        receiverBalance,
      },
    });
    await Promise.all([
      deleteCacheByPrefix("fire:"),
      deleteCacheByPrefix(`creator:${receiverId}:`),
      deleteCacheByPrefix(`monetization:profile:${senderId}`),
      deleteCacheByPrefix(`monetization:v2:profile:${senderId}`),
      deleteCacheByPrefix(`monetization:profile:${receiverId}`),
      deleteCacheByPrefix(`monetization:v2:profile:${receiverId}`),
      deleteCacheByPrefix(`profiles:uid:${senderId}`),
      deleteCacheByPrefix(`profiles:uid:${receiverId}`),
    ]);

    return {
      configured: true,
      ok: true,
      senderBalance,
      receiverBalance,
      transaction: {
        senderId,
        receiverId,
        amount,
        type: "send",
        createdAt: createdAt.toISOString(),
      },
    };
  } catch (error) {
    await writeAuditLog({
      action: "fire.send",
      status: error instanceof ApiError && error.status < 500 ? "blocked" : "failure",
      actorId: senderId,
      targetId: receiverId,
      request: input.request,
      metadata: {
        amount,
        source: "match",
        reason: error instanceof Error ? error.message : "direct_fire_send_failed",
      },
    });
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function withdrawFire(input: {
  userId?: string;
  amount?: number;
  destinationAccount?: string;
  request?: Request;
}) {
  assertSafeBody(input.request, input);

  const userId = cleanText(input.userId);
  const amount = sanitizeAmount(input.amount);

  if (!userId) throw new ApiError("Kullanici gerekli.");
  await assertAuthenticatedUser(input.request, userId);
  if (!Number.isFinite(amount) || amount < MIN_WITHDRAW_FIRE) {
    throw new ApiError(`En az ${MIN_WITHDRAW_FIRE} Fire cekebilirsin.`);
  }
  assertRateLimit(input.request, `fire:withdraw:${userId}`, 5);

  if (!hasMongoConfig()) {
    throw new ApiError("Fire cekimi icin MongoDB gerekli.", 503);
  }
  let payoutProfile: FireProfile;
  try {
    payoutProfile = await getInfluencerPayoutProfile(userId);
  } catch (error) {
    await writeAuditLog({
      action: "fire.withdraw",
      status: "blocked",
      actorId: userId,
      request: input.request,
      metadata: {
        amount,
        reason: error instanceof Error ? error.message : "fire_withdraw_not_allowed",
      },
    });
    throw error;
  }

  const currentBalance = await getProfileBalance(userId);
  if (currentBalance < amount) {
    await writeAuditLog({
      action: "fire.withdraw",
      status: "blocked",
      actorId: userId,
      request: input.request,
      metadata: { amount, currentBalance, reason: "insufficient_balance" },
    });
    throw new ApiError("Cekilebilir Fire bakiyesi yetersiz.");
  }

  const client = await getMongoClient();
  const db = await getMongoDb();
  const profiles = db.collection<FireProfile>("profiles");
  const transactions = db.collection<FireTransaction>("fire_transactions");
  const session = client.startSession();

  try {
    let balance = 0;
    const createdAt = new Date();
    const withdrawalId = crypto.randomUUID();
    let transferId = "";

    await session.withTransaction(async () => {
      const update = await profiles.updateOne(
        { uid: userId, fireBalance: { $gte: amount } },
        { $inc: { fireBalance: -amount }, $set: { updatedAt: createdAt } },
        { session },
      );
      if (update.matchedCount === 0) {
        throw new ApiError("Cekilebilir Fire bakiyesi yetersiz.");
      }

      await transactions.insertOne(
        {
          senderId: userId,
          receiverId: userId,
          amount,
          type: "withdraw",
          gatewayTransferId: withdrawalId,
          createdAt,
        },
        { session },
      );

      balance = await getProfileBalance(userId, session);
    });

    try {
      const transfer = await createStripeTransfer({
        amountMinor: amountToMinorUnits(amount),
        currency: normalizeStripeCurrency(),
        destinationAccountId: payoutProfile.stripeConnectAccountId ?? "",
        metadata: {
          purpose: "fire_withdrawal",
          uid: userId,
          withdrawalId,
        },
        idempotencyKey: `fire-withdrawal:${withdrawalId}`,
      });
      transferId = transfer.id;
      await transactions.updateOne(
        { senderId: userId, type: "withdraw", gatewayTransferId: withdrawalId },
        { $set: { gatewayTransferId: transferId } },
      );
    } catch (error) {
      await Promise.all([
        profiles.updateOne(
          { uid: userId },
          { $inc: { fireBalance: amount }, $set: { updatedAt: new Date() } },
        ),
        transactions.updateOne(
          {
            senderId: userId,
            type: "withdraw",
            gatewayTransferId: withdrawalId,
          },
          {
            $set: {
              gatewayTransferId: `failed-${withdrawalId}`,
              failureReason:
                error instanceof Error ? error.message : "stripe_transfer_failed",
            },
          },
        ),
      ]);
      throw new ApiError(
        "Stripe transferi basarisiz oldu. Fire bakiyesi geri yüklendi.",
        502,
      );
    }

    await writeAuditLog({
      action: "fire.withdraw",
      status: "success",
      actorId: userId,
      request: input.request,
      metadata: {
        amount,
        balance,
        gatewayTransferId: transferId,
      },
    });
    await createNotification({
      userId,
      type: "fire.withdraw",
      title: "Fire cekimi tamamlandi",
      body: `${amount} Fire cekimi isleme alindi.`,
      href: "/store",
      metadata: { amount, gatewayTransferId: transferId },
    });
    await Promise.all([
      deleteCacheByPrefix("fire:"),
      deleteCacheByPrefix(`creator:${userId}:`),
      deleteCacheByPrefix(`monetization:profile:${userId}`),
      deleteCacheByPrefix(`monetization:v2:profile:${userId}`),
      deleteCacheByPrefix(`profiles:uid:${userId}`),
    ]);

    return {
      configured: true,
      ok: true,
      senderBalance: balance,
      receiverBalance: balance,
      transaction: {
        senderId: userId,
        receiverId: userId,
        amount,
        type: "withdraw",
        createdAt: createdAt.toISOString(),
      },
      post: null,
    };
  } catch (error) {
    await writeAuditLog({
      action: "fire.withdraw",
      status: error instanceof ApiError && error.status < 500 ? "blocked" : "failure",
      actorId: userId,
      request: input.request,
      metadata: {
        amount,
        reason: error instanceof Error ? error.message : "fire_withdraw_failed",
      },
    });
    throw error;
  } finally {
    await session.endSession();
  }
}
