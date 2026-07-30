import { ObjectId } from "mongodb";
import { writeAuditLog } from "../admin/auditLog";
import { deleteCacheByPrefix } from "../cache/redis";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { getMonetizationSettings } from "../util/monetizationRouteUtils";
import { createNotification } from "../util/notifications";
import { createWalletId } from "../wallet/walletIds";

type FulfillmentSource = "stripe.webhook" | "stripe.confirm";

function cleanText(value: unknown, maxLength = 180) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function sanitizeAmount(value: unknown) {
  const amount = Math.floor(Number(value ?? 0));
  return Number.isFinite(amount) ? Math.max(0, amount) : 0;
}

function isPaidCheckoutSession(session: Record<string, unknown>) {
  const status = cleanText(session.payment_status, 40);
  return status === "paid" || status === "no_payment_required";
}

async function clearTokenCaches(uid: string) {
  await Promise.all([
    deleteCacheByPrefix(`monetization:profile:${uid}`),
    deleteCacheByPrefix(`monetization:v2:profile:${uid}`),
    deleteCacheByPrefix(`profiles:uid:${uid}`),
    deleteCacheByPrefix(`profiles:v2:uid:${uid}`),
    deleteCacheByPrefix(`profiles:v3:uid:${uid}`),
    deleteCacheByPrefix(`profiles:graphql:${uid}:`),
  ]);
}

async function clearBadgeCaches(uid: string) {
  await Promise.all([
    clearTokenCaches(uid),
    deleteCacheByPrefix("follows:"),
    deleteCacheByPrefix("feed:"),
  ]);
}

async function fulfillTokenPurchase(
  session: Record<string, unknown>,
  source: FulfillmentSource,
) {
  const metadata = asRecord(session.metadata);
  const sessionId = cleanText(session.id, 180);
  const uid = cleanText(metadata.uid, 160);
  const packageId = cleanText(metadata.packageId, 80);
  if (!sessionId || !uid || !packageId) {
    return { ignored: true, reason: "missing_token_metadata" };
  }

  const db = await getMongoDb();
  const orders = db.collection("store_orders");
  const profiles = db.collection("profiles");
  const order = await orders.findOne({
    gatewaySessionId: sessionId,
    uid,
    packageId,
  });
  if (!order) {
    await writeAuditLog({
      action: source,
      status: "failure",
      actorId: uid,
      metadata: { sessionId, packageId, reason: "order_not_found" },
    });
    return { error: "Sipariş bulunamadı.", status: 404 };
  }
  if (order.status === "paid" && order.balanceAppliedAt) {
    return {
      duplicate: true,
      type: "tokens",
      tokens: sanitizeAmount(order.tokens),
    };
  }

  const stripeAmount = sanitizeAmount(session.amount_total);
  const orderAmount = sanitizeAmount(order.amountMinor);
  if (orderAmount > 0 && stripeAmount > 0 && stripeAmount !== orderAmount) {
    await writeAuditLog({
      action: source,
      status: "failure",
      actorId: uid,
      metadata: {
        sessionId,
        packageId,
        orderAmount,
        stripeAmount,
        reason: "amount_mismatch",
      },
    });
    return { error: "Ödeme tutarı eşleşmedi.", status: 400 };
  }

  const now = new Date();
  const staleLockBefore = new Date(Date.now() - 5 * 60_000);
  const lockId = crypto.randomUUID();
  // Kritik idempotency noktası: Stripe webhook'u ve başarı dönüşü aynı anda
  // çalışabilir. Bu nedenle önce siparişe kısa ömürlü bir fulfillment kilidi
  // koyuyoruz; kilidi alamayan ikinci işlem bakiyeyi tekrar artıramaz.
  const lockedOrder = await orders.findOneAndUpdate(
    {
      _id: order._id,
      balanceAppliedAt: { $exists: false },
      $or: [
        { fulfillmentLockedAt: { $exists: false } },
        { fulfillmentLockedAt: { $lt: staleLockBefore } },
      ],
    },
    {
      $set: {
        status: "applying",
        stripePaymentStatus: cleanText(session.payment_status, 40),
        fulfillmentLockId: lockId,
        fulfillmentLockedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!lockedOrder) {
    const latest = await orders.findOne({ _id: order._id });
    if (latest?.status === "paid" && latest.balanceAppliedAt) {
      return {
        duplicate: true,
        type: "tokens",
        tokens: sanitizeAmount(latest.tokens),
      };
    }
    return { pending: true, reason: "token_fulfillment_locked" };
  }

  const tokens = sanitizeAmount(lockedOrder.tokens);
  // Bu artırım yalnızca kilidi alan işlem tarafından yapılır. Böylece ödeme
  // başarılıysa Fire bakiyesi kesin güncellenir, fakat aynı session ikinci kez
  // işlendiğinde kullanıcıya fazladan Fire yazılmaz.
  await profiles.updateOne(
    { uid },
    {
      $inc: { tokenBalance: tokens },
      $set: { updatedAt: now },
      $setOnInsert: {
        uid,
        displayName: lockedOrder.displayName,
        walletId: createWalletId(),
        createdAt: now,
      },
    },
    { upsert: true },
  );
  await orders.updateOne(
    { _id: lockedOrder._id, fulfillmentLockId: lockId },
    {
      $set: {
        status: "paid",
        stripePaymentStatus: cleanText(session.payment_status, 40),
        balanceAppliedAt: now,
        updatedAt: now,
      },
      $unset: { fulfillmentLockId: "", fulfillmentLockedAt: "" },
    },
  );
  await createNotification({
    userId: uid,
    type: "store.purchase",
    title: "Fire yüklendi",
    body: `${tokens} Fire bakiyene eklendi.`,
    href: "/store",
    metadata: { packageId, gatewaySessionId: sessionId },
  });
  await writeAuditLog({
    action: source,
    status: "success",
    actorId: uid,
    metadata: { sessionId, tokens, packageId, purpose: "token_purchase" },
  });
  await clearTokenCaches(uid);
  return { ok: true, type: "tokens", tokens };
}

async function fulfillBadgePurchase(
  session: Record<string, unknown>,
  source: FulfillmentSource,
) {
  const metadata = asRecord(session.metadata);
  const sessionId = cleanText(session.id, 180);
  const uid = cleanText(metadata.uid, 160);
  const badgeId = cleanText(metadata.badgeId, 80);
  const orderId = cleanText(metadata.orderId, 80);
  const settings = await getMonetizationSettings();
  const badge = settings.badgeProducts.find((item) => item.id === badgeId);
  if (!sessionId || !uid || !badge || !ObjectId.isValid(orderId)) {
    return { ignored: true, reason: "missing_badge_metadata" };
  }

  const db = await getMongoDb();
  const orders = db.collection("badge_orders");
  const profiles = db.collection("profiles");
  const orderObjectId = new ObjectId(orderId);
  const order = await orders.findOne({ _id: orderObjectId, uid, badgeId });
  if (!order) {
    await writeAuditLog({
      action: source,
      status: "failure",
      actorId: uid,
      metadata: {
        sessionId,
        badgeId,
        orderId,
        reason: "badge_order_not_found",
      },
    });
    return { error: "Rozet siparişi bulunamadı.", status: 404 };
  }
  if (order.status === "paid" && order.badgeAppliedAt) {
    return { duplicate: true, type: "badge", badgeId };
  }

  const stripeAmount = sanitizeAmount(session.amount_total);
  const orderAmount = sanitizeAmount(order.amountMinor);
  if (orderAmount > 0 && stripeAmount > 0 && stripeAmount !== orderAmount) {
    await writeAuditLog({
      action: source,
      status: "failure",
      actorId: uid,
      metadata: {
        sessionId,
        badgeId,
        orderAmount,
        stripeAmount,
        reason: "amount_mismatch",
      },
    });
    return { error: "Rozet ödeme tutarı eşleşmedi.", status: 400 };
  }

  const now = new Date();
  const staleLockBefore = new Date(Date.now() - 5 * 60_000);
  const lockId = crypto.randomUUID();
  // Rozet için de aynı idempotency kuralı geçerli: ödeme dönüşü ve webhook aynı
  // anda çalışırsa kilit sadece bir işlemin rozeti profile eklemesine izin verir.
  const lockedOrder = await orders.findOneAndUpdate(
    {
      _id: orderObjectId,
      badgeAppliedAt: { $exists: false },
      $or: [
        { fulfillmentLockedAt: { $exists: false } },
        { fulfillmentLockedAt: { $lt: staleLockBefore } },
      ],
    },
    {
      $set: {
        status: "applying",
        stripeSessionId: sessionId,
        stripePaymentStatus: cleanText(session.payment_status, 40),
        fulfillmentLockId: lockId,
        fulfillmentLockedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!lockedOrder) {
    const latest = await orders.findOne({ _id: orderObjectId });
    if (latest?.status === "paid" && latest.badgeAppliedAt) {
      return { duplicate: true, type: "badge", badgeId };
    }
    return { pending: true, reason: "badge_fulfillment_locked" };
  }

  // Profil update'i set/addToSet ile yapılır. Aynı rozet daha önce eklenmişse
  // addToSet tekrar kayıt üretmez; yine de sipariş sadece kilidi alan işlemle
  // paid durumuna alınır.
  await profiles.updateOne(
    { uid },
    {
      $set: { badge: badge.id, updatedAt: now },
      $addToSet: { badges: badge.id },
    },
  );
  await orders.updateOne(
    { _id: lockedOrder._id, fulfillmentLockId: lockId },
    {
      $set: {
        status: "paid",
        stripeSessionId: sessionId,
        stripePaymentStatus: cleanText(session.payment_status, 40),
        badgeAppliedAt: now,
        updatedAt: now,
      },
      $unset: { fulfillmentLockId: "", fulfillmentLockedAt: "" },
    },
  );
  await createNotification({
    userId: uid,
    type: "badge.purchase",
    title: "Rozet aktif",
    body: `${badge.name} rozeti profiline eklendi.`,
    href: "/store",
    metadata: { badgeId, stripeSessionId: sessionId },
  });
  await writeAuditLog({
    action: source,
    status: "success",
    actorId: uid,
    metadata: { sessionId, badgeId, purpose: "badge_purchase" },
  });
  await clearBadgeCaches(uid);
  return { ok: true, type: "badge", badgeId, badgeName: badge.name };
}

export async function fulfillCheckoutSession(
  session: Record<string, unknown>,
  source: FulfillmentSource = "stripe.confirm",
) {
  if (!hasMongoConfig()) {
    return { error: "Ödeme işlemek için MongoDB gerekli.", status: 503 };
  }
  if (!isPaidCheckoutSession(session)) {
    return {
      pending: true,
      reason: "checkout_not_paid",
      paymentStatus: cleanText(session.payment_status, 40),
    };
  }

  const metadata = asRecord(session.metadata);
  const purpose = cleanText(metadata.purpose, 80);
  if (purpose === "token_purchase") {
    return fulfillTokenPurchase(session, source);
  }
  if (purpose === "badge_purchase") {
    return fulfillBadgePurchase(session, source);
  }
  return { ignored: true, reason: "unknown_checkout_purpose" };
}
