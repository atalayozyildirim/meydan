import { NextResponse } from "next/server";
import { getMongoDb, hasMongoConfig } from "../../../../lib/db/mongodb";
import {
  createStripeCheckoutSession,
  normalizeStripeCurrency,
} from "../../../../lib/payment/stripe";
import { publicOriginFromRequest } from "../../../../lib/security/requestOrigin";
import { getMonetizationSettings } from "../../../../lib/util/monetizationRouteUtils";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../../lib/security";
import { verifyAuthRequest } from "../../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const uid = cleanText(body?.uid, 120);
  const displayName = cleanText(body?.displayName, 80) || "Meydan";
  const email = cleanText(body?.email, 160);
  const action = cleanText(body?.action, 40);
  if (!uid || action !== "purchase_badge") {
    return NextResponse.json(
      { error: "Gecersiz Stripe odeme istegi." },
      { status: 400 },
    );
  }
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }
  const rateLimited = checkRateLimit({
    key: `stripe:checkout:${getClientIp(request)}:${uid}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Stripe odemeleri icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const badgeId = cleanText(body?.badgeId, 80);
  const settings = await getMonetizationSettings();
  if (settings.maintenance.enabled) {
    return NextResponse.json(
      {
        code: "payment_maintenance",
        error:
          settings.maintenance.message ||
          "Ödeme sistemi kısa bir bakımda. Kartından çekim yapılmadı; biraz sonra tekrar dene.",
      },
      { status: 503 },
    );
  }
  const badge = settings.badgeProducts.find((item) => item.id === badgeId);
  if (!badge?.amountMinor) {
    return NextResponse.json({ error: "Gecersiz rozet." }, { status: 400 });
  }

  const db = await getMongoDb();
  const existing = await db
    .collection("profiles")
    .findOne({ uid }, { projection: { badges: 1, badge: 1 } });
  const owned = new Set(
    [
      ...(Array.isArray(existing?.badges) ? existing.badges : []),
      existing?.badge,
    ].filter(Boolean),
  );
  if (owned.has(badge.id)) {
    return NextResponse.json({ error: "Bu rozet zaten hesabinda." }, { status: 409 });
  }

  const origin = publicOriginFromRequest(request);
  const order = {
    uid,
    displayName,
    email,
    badgeId: badge.id,
    badgeName: badge.name,
    amountMinor: badge.amountMinor,
    currency: normalizeStripeCurrency(badge.currency),
    status: "pending",
    createdAt: new Date(),
  };
  const insert = await db.collection("badge_orders").insertOne(order);
  const session = await createStripeCheckoutSession({
    successUrl: `${origin}/store?payment=success&type=badge&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/store?payment=cancelled&type=badge`,
    clientReferenceId: uid,
    lineItem: {
      name: badge.name,
      description: "Meydan profil rozeti",
      amountMinor: badge.amountMinor,
      currency: badge.currency ?? "TRY",
    },
    metadata: {
      purpose: "badge_purchase",
      uid,
      badgeId: badge.id,
      orderId: insert.insertedId.toString(),
    },
    idempotencyKey: `badge:${uid}:${badge.id}:${insert.insertedId.toString()}`,
  });
  await db
    .collection("badge_orders")
    .updateOne(
      { _id: insert.insertedId },
      { $set: { stripeSessionId: session.id, updatedAt: new Date() } },
    );

  return NextResponse.json({
    configured: true,
    checkoutUrl: session.url,
    receipt: "Stripe odeme sayfasi hazirlandi.",
  });
}
