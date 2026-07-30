import { NextResponse } from "next/server";
import { getMongoDb, hasMongoConfig } from "../../../../lib/db/mongodb";
import {
  createStripeAccountLink,
  createStripeExpressAccount,
  retrieveStripeAccount,
  StripeApiError,
  type StripeConnectAccount,
} from "../../../../lib/payment/stripe";
import { publicOriginFromRequest } from "../../../../lib/security/requestOrigin";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../../lib/security";
import { verifyAuthRequest } from "../../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function canUseCreatorPayouts(profile: Record<string, unknown> | null) {
  return Boolean(
    profile &&
    (profile.role === "influencer" || profile.influencerApprovedAt) &&
    profile.isBanned !== true,
  );
}

function stripeStatus(account?: StripeConnectAccount | null) {
  if (!account) return null;
  return {
    accountId: account.id,
    chargesEnabled: account.charges_enabled === true,
    payoutsEnabled: account.payouts_enabled === true,
    detailsSubmitted: account.details_submitted === true,
    currentlyDue: account.requirements?.currently_due ?? [],
    eventuallyDue: account.requirements?.eventually_due ?? [],
    pastDue: account.requirements?.past_due ?? [],
    disabledReason: account.requirements?.disabled_reason ?? "",
  };
}

function isConnectNotEnabled(error: unknown) {
  return (
    error instanceof StripeApiError &&
    /signed up for Connect|platform.*connect|connect.*not.*enabled|connect.*inactive/i.test(
      error.message,
    )
  );
}

function stripeConnectBlockedResponse(error: unknown) {
  const message =
    error instanceof StripeApiError
      ? error.message
      : "Stripe Connect hesabı oluşturulamadı.";
  return NextResponse.json(
    {
      error: "Stripe Connect henüz aktif değil.",
      code: "stripe_connect_not_enabled",
      detail: message,
      dashboardChecklist: {
        tr: [
          "Stripe Dashboard > Connect bölümünden Connect'i etkinleştir.",
          "Connect Onboarding/Express ayarlarında marka adı, renk ve ikon alanlarını tamamla.",
          "STRIPE_SECRET_KEY doğru modda olsun: test için sk_test, canlı için sk_live.",
          "STRIPE_CONNECT_COUNTRY sadece hedef ülke kesin biliniyorsa iki harfli ISO kodu olarak girilsin; boş bırakılırsa Stripe platform ülkesini kullanır.",
          "Sadece creator çekimi gerekiyorsa STRIPE_CONNECT_CARD_PAYMENTS değerini true yapma; varsayılan transfers-only çalışır.",
          "Webhook endpoint ve STRIPE_WEBHOOK_SECRET aynı Stripe modundan alınmalı.",
        ],
        en: [
          "Enable Connect in Stripe Dashboard > Connect.",
          "Complete Connect Onboarding/Express branding: business name, color, and icon.",
          "Make sure STRIPE_SECRET_KEY matches the intended mode: sk_test for test, sk_live for live.",
          "Set STRIPE_CONNECT_COUNTRY only when the target country is known as a two-letter ISO code; otherwise Stripe uses the platform country.",
          "If you only need creator payouts, do not set STRIPE_CONNECT_CARD_PAYMENTS to true; the default is transfers-only.",
          "Use the webhook endpoint and STRIPE_WEBHOOK_SECRET from the same Stripe mode.",
        ],
      },
    },
    { status: 424 },
  );
}

function stripeConfigErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (!/STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET/.test(message)) return null;
  return NextResponse.json(
    {
      error: "Stripe ayarı hatalı.",
      code: "stripe_config_error",
      detail: message || "Stripe ortam değişkenleri kontrol edilmeli.",
      dashboardChecklist: {
        tr: [
          "STRIPE_SECRET_KEY Stripe secret key olmalı: test için sk_test_..., canlı için sk_live_...",
          "STRIPE_WEBHOOK_SECRET webhook signing secret olmalı: whsec_... ile başlamalı.",
          "Publishable key (pk_test_... / pk_live_...) server secret alanlarına yazılmamalı.",
          "Kullanılan key ve webhook secret aynı Stripe modundan alınmalı.",
        ],
        en: [
          "STRIPE_SECRET_KEY must be a Stripe secret key: sk_test_... for test, sk_live_... for live.",
          "STRIPE_WEBHOOK_SECRET must be a webhook signing secret starting with whsec_...",
          "Do not put publishable keys (pk_test_... / pk_live_...) in server secret fields.",
          "Use the key and webhook secret from the same Stripe mode.",
        ],
      },
    },
    { status: 503 },
  );
}

function stripeApiErrorResponse(error: StripeApiError) {
  return NextResponse.json(
    {
      error: "Stripe Connect işlemi tamamlanamadı.",
      code: error.code || "stripe_connect_error",
      detail: error.message,
      docUrl: error.docUrl || "",
    },
    { status: error.status >= 400 && error.status < 500 ? 400 : 502 },
  );
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const uid = cleanText(params.get("uid"), 120);
  if (!uid) return NextResponse.json({ error: "Kullanici gerekli." }, { status: 400 });
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Stripe Connect icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const db = await getMongoDb();
  const profile = await db.collection("profiles").findOne(
    { uid },
    {
      projection: {
        role: 1,
        influencerApprovedAt: 1,
        isBanned: 1,
        stripeConnectAccountId: 1,
        stripeConnect: 1,
      },
    },
  );
  if (!canUseCreatorPayouts(profile)) {
    return NextResponse.json({ connected: false, eligible: false });
  }

  const accountId = cleanText(profile?.stripeConnectAccountId, 120);
  if (!accountId) return NextResponse.json({ connected: false, eligible: true });
  let account: StripeConnectAccount;
  try {
    account = await retrieveStripeAccount(accountId);
  } catch (error) {
    const configResponse = stripeConfigErrorResponse(error);
    if (configResponse) return configResponse;
    if (isConnectNotEnabled(error)) return stripeConnectBlockedResponse(error);
    if (error instanceof StripeApiError) return stripeApiErrorResponse(error);
    throw error;
  }
  const status = stripeStatus(account);
  await db
    .collection("profiles")
    .updateOne({ uid }, { $set: { stripeConnect: status, updatedAt: new Date() } });
  return NextResponse.json({
    connected: status?.payoutsEnabled === true,
    eligible: true,
    stripeConnect: status,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const uid = cleanText(body?.uid, 120);
  const email = cleanText(body?.email, 160);
  const displayName = cleanText(body?.displayName, 80) || "Meydan Creator";
  if (!uid) return NextResponse.json({ error: "Kullanici gerekli." }, { status: 400 });
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }
  const rateLimited = checkRateLimit({
    key: `stripe:connect:${getClientIp(request)}:${uid}`,
    limit: 6,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Stripe Connect icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const db = await getMongoDb();
  const profile = await db.collection("profiles").findOne(
    { uid },
    {
      projection: {
        uid: 1,
        role: 1,
        influencerApprovedAt: 1,
        isBanned: 1,
        stripeConnectAccountId: 1,
        email: 1,
        displayName: 1,
      },
    },
  );
  if (!canUseCreatorPayouts(profile)) {
    return NextResponse.json(
      { error: "Stripe Connect icin onayli creator hesabi gerekli." },
      { status: 403 },
    );
  }

  let accountId = cleanText(profile?.stripeConnectAccountId, 120);
  try {
    if (!accountId) {
      const account = await createStripeExpressAccount({
        email: email || cleanText(profile?.email, 160),
        displayName: displayName || cleanText(profile?.displayName, 80),
        userId: uid,
        idempotencyKey: `connect-account:${uid}`,
      });
      accountId = account.id;
      await db.collection("profiles").updateOne(
        { uid },
        {
          $set: {
            stripeConnectAccountId: accountId,
            stripeConnect: stripeStatus(account),
            updatedAt: new Date(),
          },
        },
      );
    }

    const origin = publicOriginFromRequest(request);
    const link = await createStripeAccountLink({
      accountId,
      refreshUrl: `${origin}/store?stripe_connect=refresh`,
      returnUrl: `${origin}/store?stripe_connect=return`,
    });
    return NextResponse.json({ onboardingUrl: link.url, accountId });
  } catch (error) {
    const configResponse = stripeConfigErrorResponse(error);
    if (configResponse) return configResponse;
    if (isConnectNotEnabled(error)) return stripeConnectBlockedResponse(error);
    if (error instanceof StripeApiError) return stripeApiErrorResponse(error);
    throw error;
  }
}
