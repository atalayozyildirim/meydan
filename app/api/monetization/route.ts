import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { writeAuditLog } from "../../../lib/admin/auditLog";
import { cacheJson, deleteCacheByPrefix } from "../../../lib/cache/redis";
import { getMongoClient, getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import {
  amountToMinorUnits,
  createStripeTransfer,
  normalizeStripeCurrency,
} from "../../../lib/payment/stripe";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../lib/security";
import { verifyAuthRequest } from "../../../lib/server/serverAuth";
import { createWalletId } from "../../../lib/wallet/walletIds";

import {
  cleanText,
  createPaymentSession,
  ensureWalletId,
  getBoostActive,
  getMonetizationSettings,
  publicPackage,
  publicBadgeProduct,
  sanitizeBalance,
  type MonetizationProfile,
  type PurchasePackageId,
} from "../../../lib/util/monetizationRouteUtils";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const uid = cleanText(params.get("uid"), 120);
  if (!uid) {
    return NextResponse.json({ error: "Kullanici id gerekli." }, { status: 400 });
  }
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Magaza icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const payload = await cacheJson(`monetization:v2:profile:${uid}`, 20, async () => {
    const settings = await getMonetizationSettings();
    const db = await getMongoDb();
    const profile = await db
      .collection<MonetizationProfile>("profiles")
      .findOne({ uid });
    const walletId = await ensureWalletId(db, uid, profile?.displayName || "Meydan");
    const tokenBalance = sanitizeBalance(profile?.tokenBalance);
    const boostExpiresAt = profile?.boostExpiresAt;
    const communityBoostExpiresAt = profile?.communityBoostExpiresAt;
    const profileBoostExpiresAt = profile?.profileBoostExpiresAt;
    const feedBoostExpiresAt = profile?.feedBoostExpiresAt;

    return {
      configured: true,
      walletId,
      tokenBalance,
      supportBalance: sanitizeBalance(profile?.supportBalance),
      fireBalance: sanitizeBalance(profile?.fireBalance),
      boostExpiresAt,
      boostActive: getBoostActive(boostExpiresAt),
      boostTargets: {
        community: {
          active: getBoostActive(communityBoostExpiresAt ?? boostExpiresAt),
          expiresAt: communityBoostExpiresAt ?? boostExpiresAt,
        },
        profile: {
          active: getBoostActive(profileBoostExpiresAt ?? boostExpiresAt),
          expiresAt: profileBoostExpiresAt ?? boostExpiresAt,
        },
        feed: {
          active: getBoostActive(feedBoostExpiresAt ?? boostExpiresAt),
          expiresAt: feedBoostExpiresAt ?? boostExpiresAt,
        },
      },
      currencyName: "Fire",
      exchangeRateLabel: "1 Fire = 1 TL",
      packages: settings.tokenPackages.map(publicPackage),
      badges: settings.badgeProducts.map(publicBadgeProduct),
      boost: settings.boost,
      supportPresets: settings.supportPresets,
      maintenance: settings.maintenance,
    };
  });
  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const uid = cleanText(body?.uid, 120);
  const displayName = cleanText(body?.displayName, 80);
  const action = cleanText(body?.action, 40);

  if (!uid || !displayName || !action) {
    return NextResponse.json(
      { error: "Kullanici, ad ve islem gerekli." },
      { status: 400 },
    );
  }

  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const rateLimited = checkRateLimit({
    key: `monetization:${getClientIp(request)}:${uid}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  if (action === "purchase_tokens") {
    if (!hasMongoConfig()) {
      return NextResponse.json(
        { error: "Magaza icin MongoDB gerekli." },
        { status: 503 },
      );
    }

    const settings = await getMonetizationSettings();
    if (settings.maintenance.enabled) {
      return NextResponse.json(
        {
          code: "payment_maintenance",
          error:
            settings.maintenance.message ||
            "Ödeme sistemi kısa bir bakımda. Fire ve rozet satın alma birazdan tekrar açılacak.",
        },
        { status: 503 },
      );
    }
    const packageId = cleanText(body?.packageId, 40) as PurchasePackageId;
    const selectedPackage = settings.tokenPackages.find(
      (item) => item.id === packageId,
    );
    if (!selectedPackage) {
      return NextResponse.json({ error: "Gecersiz paket." }, { status: 400 });
    }

    const db = await getMongoDb();
    let paymentSession;
    try {
      paymentSession = await createPaymentSession({
        uid,
        displayName,
        selectedPackage,
        request,
      });
    } catch (error) {
      await writeAuditLog({
        action: "store.purchase",
        status: "failure",
        actorId: uid,
        request,
        metadata: {
          packageId,
          amountMinor: selectedPackage.amountMinor,
          reason: error instanceof Error ? error.message : "payment_start_failed",
        },
      });
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "Odeme baslatilamadi.",
        },
        { status: 502 },
      );
    }

    await db.collection("store_orders").insertOne({
      uid,
      displayName,
      packageId: selectedPackage.id,
      tokens: selectedPackage.tokens,
      amountMinor: selectedPackage.amountMinor,
      currency: selectedPackage.currency ?? "TRY",
      paymentAccountId: selectedPackage.paymentAccountId,
      gatewayPriceId: selectedPackage.gatewayPriceId,
      gatewaySessionId: paymentSession.id,
      status: paymentSession.paid ? "paid" : "pending",
      createdAt: new Date(),
    });

    if (!paymentSession.paid) {
      await writeAuditLog({
        action: "store.purchase",
        status: "pending",
        actorId: uid,
        request,
        metadata: {
          packageId: selectedPackage.id,
          tokens: selectedPackage.tokens,
          amountMinor: selectedPackage.amountMinor,
          currency: selectedPackage.currency ?? "TRY",
          gatewaySessionId: paymentSession.id,
        },
      });
      return NextResponse.json({
        configured: true,
        checkoutUrl: paymentSession.checkoutUrl || undefined,
        receipt: "Odeme sayfasi hazirlandi. Odeme tamamlaninca bakiye eklenecek.",
      });
    }

    const profiles = db.collection<MonetizationProfile>("profiles");
    await profiles.updateOne(
      { uid },
      {
        $inc: { tokenBalance: selectedPackage.tokens },
        $set: { uid, displayName, updatedAt: new Date() },
        $setOnInsert: { walletId: createWalletId(), createdAt: new Date() },
      },
      { upsert: true },
    );
    const nextProfile = await profiles.findOne({ uid });
    await writeAuditLog({
      action: "store.purchase",
      status: "success",
      actorId: uid,
      request,
      metadata: {
        packageId: selectedPackage.id,
        tokens: selectedPackage.tokens,
        amountMinor: selectedPackage.amountMinor,
        currency: selectedPackage.currency ?? "TRY",
        gatewaySessionId: paymentSession.id,
        tokenBalance: sanitizeBalance(nextProfile?.tokenBalance),
      },
    });
    await Promise.all([
      deleteCacheByPrefix(`monetization:profile:${uid}`),
      deleteCacheByPrefix(`monetization:v2:profile:${uid}`),
      deleteCacheByPrefix(`profiles:uid:${uid}`),
    ]);
    return NextResponse.json({
      configured: true,
      tokenBalance: sanitizeBalance(nextProfile?.tokenBalance),
      boostExpiresAt: nextProfile?.boostExpiresAt,
      boostActive: getBoostActive(nextProfile?.boostExpiresAt),
      receipt: `${selectedPackage.tokens} Fire eklendi (${selectedPackage.priceLabel})`,
    });
  }

  if (action === "activate_boost") {
    const settings = await getMonetizationSettings();
    if (settings.maintenance.enabled) {
      return NextResponse.json(
        {
          code: "payment_maintenance",
          error:
            settings.maintenance.message ||
            "Ödeme sistemi kısa bir bakımda. Fire işlemleri birazdan tekrar açılacak.",
        },
        { status: 503 },
      );
    }
    // Boost maliyeti ve suresi client'tan okunmaz; DB/server ayari neyse
    // burada tekrar hesaplanir. Boylece kullanici istegiyle fiyat dusurulemez.
    const { cost, durationMinutes } = settings.boost;
    const target = ["community", "profile", "feed"].includes(cleanText(body?.target, 24))
      ? cleanText(body?.target, 24)
      : "community";
    const targetField =
      target === "profile"
        ? "profileBoostExpiresAt"
        : target === "feed"
          ? "feedBoostExpiresAt"
          : "communityBoostExpiresAt";
    const boostUntil = new Date(Date.now() + durationMinutes * 60_000).toISOString();

    if (!hasMongoConfig()) {
      return NextResponse.json(
        { error: "Magaza icin MongoDB gerekli." },
        { status: 503 },
      );
    }

    const db = await getMongoDb();
    const profiles = db.collection<MonetizationProfile>("profiles");
    const current = await profiles.findOne({ uid });
    const balance = sanitizeBalance(current?.tokenBalance);
    if (balance < cost) {
      await writeAuditLog({
        action: "store.boost",
        status: "blocked",
        actorId: uid,
        request,
        metadata: { cost, balance, reason: "insufficient_token_balance" },
      });
      return NextResponse.json({ error: "Yetersiz jeton." }, { status: 400 });
    }

    await profiles.updateOne(
      { uid },
      {
        $set: {
          uid,
          displayName,
          ...(target === "community" ? { boostExpiresAt: boostUntil } : {}),
          [targetField]: boostUntil,
          updatedAt: new Date(),
        },
        $inc: { tokenBalance: -cost },
        $setOnInsert: { walletId: createWalletId(), createdAt: new Date() },
      },
      { upsert: true },
    );

    const nextProfile = await profiles.findOne({ uid });
    await writeAuditLog({
      action: "store.boost",
      status: "success",
      actorId: uid,
      request,
      metadata: {
        cost,
        durationMinutes,
        target,
        boostExpiresAt: boostUntil,
        tokenBalance: sanitizeBalance(nextProfile?.tokenBalance),
      },
    });
    await Promise.all([
      deleteCacheByPrefix(`monetization:profile:${uid}`),
      deleteCacheByPrefix(`monetization:v2:profile:${uid}`),
      deleteCacheByPrefix(`profiles:uid:${uid}`),
      deleteCacheByPrefix("feed:"),
      deleteCacheByPrefix("communities:"),
    ]);
    return NextResponse.json({
      configured: true,
      tokenBalance: sanitizeBalance(nextProfile?.tokenBalance),
      boostExpiresAt: nextProfile?.boostExpiresAt,
      boostActive: true,
      receipt: `${target === "profile" ? "Profil" : target === "feed" ? "Feed" : "Topluluk"} boost aktif (${durationMinutes} dk)`,
    });
  }

  if (action === "request_withdrawal") {
    const settings = await getMonetizationSettings();
    if (settings.maintenance.enabled) {
      return NextResponse.json(
        {
          code: "payment_maintenance",
          error:
            settings.maintenance.message ||
            "Ödeme sistemi kısa bir bakımda. Çekim talepleri birazdan tekrar açılacak.",
        },
        { status: 503 },
      );
    }
    const amount = Math.floor(Number(body?.amount ?? 0));

    if (!Number.isFinite(amount) || amount < 50) {
      await writeAuditLog({
        action: "store.withdrawal",
        status: "blocked",
        actorId: uid,
        request,
        metadata: { amount, reason: "below_minimum" },
      });
      return NextResponse.json(
        { error: "En az 50 Fire çekim talebi oluşturabilirsin." },
        { status: 400 },
      );
    }

    if (!hasMongoConfig()) {
      return NextResponse.json(
        { error: "Magaza icin MongoDB gerekli." },
        { status: 503 },
      );
    }

    const client = await getMongoClient();
    const db = await getMongoDb();
    const profiles = db.collection<MonetizationProfile>("profiles");
    const profile = await profiles.findOne(
      { uid },
      {
        projection: {
          supportBalance: 1,
          role: 1,
          influencerApprovedAt: 1,
          stripeConnectAccountId: 1,
          stripeConnect: 1,
        },
      },
    );
    const isCreator =
      profile?.role === "influencer" || Boolean(profile?.influencerApprovedAt);
    if (!isCreator) {
      return NextResponse.json(
        { error: "Cekim icin onayli creator hesabi gerekli." },
        { status: 403 },
      );
    }
    if (
      !profile?.stripeConnectAccountId ||
      profile.stripeConnect?.payoutsEnabled !== true
    ) {
      return NextResponse.json(
        { error: "Cekim icin once Stripe hesabi bagla." },
        { status: 400 },
      );
    }
    if (sanitizeBalance(profile.supportBalance) < amount) {
      await writeAuditLog({
        action: "store.withdrawal",
        status: "blocked",
        actorId: uid,
        request,
        metadata: { amount, reason: "insufficient_support_balance" },
      });
      return NextResponse.json(
        { error: "Cekilebilir bakiye yetersiz." },
        { status: 400 },
      );
    }

    const session = client.startSession();
    let withdrawalId = "";
    try {
      await session.withTransaction(async () => {
        const reserve = await profiles.updateOne(
          { uid, supportBalance: { $gte: amount } },
          {
            $inc: { supportBalance: -amount },
            $set: { uid, displayName, updatedAt: new Date() },
          },
          { session },
        );
        if (reserve.matchedCount === 0) throw new Error("Cekilebilir bakiye yetersiz.");
        const insert = await db.collection("withdrawal_requests").insertOne(
          {
            uid,
            displayName,
            amount,
            currency: normalizeStripeCurrency(),
            stripeConnectAccountId: profile.stripeConnectAccountId,
            status: "processing",
            provider: "stripe",
            createdAt: new Date(),
          },
          { session },
        );
        withdrawalId = insert.insertedId.toString();
      });
    } finally {
      await session.endSession();
    }

    let transferId = "";
    try {
      const transfer = await createStripeTransfer({
        amountMinor: amountToMinorUnits(amount),
        currency: normalizeStripeCurrency(),
        destinationAccountId: profile.stripeConnectAccountId,
        metadata: {
          purpose: "creator_withdrawal",
          uid,
          withdrawalId,
        },
        idempotencyKey: `creator-withdrawal:${withdrawalId}`,
      });
      transferId = transfer.id;
      await db.collection("withdrawal_requests").updateOne(
        { uid, _id: new ObjectId(withdrawalId) },
        {
          $set: {
            status: "paid",
            stripeTransferId: transferId,
            paidAt: new Date(),
            updatedAt: new Date(),
          },
        },
      );
    } catch (error) {
      await Promise.all([
        profiles.updateOne(
          { uid },
          { $inc: { supportBalance: amount }, $set: { updatedAt: new Date() } },
        ),
        db.collection("withdrawal_requests").updateOne(
          { uid, _id: new ObjectId(withdrawalId) },
          {
            $set: {
              status: "failed",
              failureReason:
                error instanceof Error ? error.message : "stripe_transfer_failed",
              updatedAt: new Date(),
            },
          },
        ),
      ]);
      await writeAuditLog({
        action: "store.withdrawal",
        status: "failure",
        actorId: uid,
        request,
        metadata: {
          amount,
          withdrawalId,
          reason: error instanceof Error ? error.message : "stripe_transfer_failed",
        },
      });
      return NextResponse.json(
        { error: "Stripe transferi basarisiz oldu. Bakiye geri yüklendi." },
        { status: 502 },
      );
    }

    const nextProfile = await profiles.findOne({ uid });
    await writeAuditLog({
      action: "store.withdrawal",
      status: "success",
      actorId: uid,
      request,
      metadata: {
        amount,
        withdrawalId,
        stripeTransferId: transferId,
        supportBalance: sanitizeBalance(nextProfile?.supportBalance),
      },
    });
    await Promise.all([
      deleteCacheByPrefix(`monetization:profile:${uid}`),
      deleteCacheByPrefix(`monetization:v2:profile:${uid}`),
      deleteCacheByPrefix(`profiles:uid:${uid}`),
    ]);
    return NextResponse.json({
      configured: true,
      tokenBalance: sanitizeBalance(nextProfile?.tokenBalance),
      supportBalance: sanitizeBalance(nextProfile?.supportBalance),
      receipt: `${amount} Fire Stripe hesabına aktarıldı.`,
    });
  }

  return NextResponse.json({ error: "Gecersiz islem." }, { status: 400 });
}
