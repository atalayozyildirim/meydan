import { NextResponse } from "next/server";
import { writeAuditLog } from "../../../../lib/admin/auditLog";
import { deleteCacheByPrefix } from "../../../../lib/cache/redis";
import { getMongoDb, hasMongoConfig } from "../../../../lib/db/mongodb";
import { fulfillCheckoutSession } from "../../../../lib/payment/paymentFulfillment";
import { constructStripeWebhookEvent } from "../../../../lib/payment/stripe";

function cleanText(value: unknown, maxLength = 180) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

async function applyConnectAccountUpdate(account: Record<string, unknown>) {
  const accountId = cleanText(account.id, 160);
  if (!accountId) return { ignored: true };
  const status = {
    accountId,
    chargesEnabled: account.charges_enabled === true,
    payoutsEnabled: account.payouts_enabled === true,
    detailsSubmitted: account.details_submitted === true,
    currentlyDue: Array.isArray(asRecord(account.requirements).currently_due)
      ? asRecord(account.requirements).currently_due
      : [],
    eventuallyDue: Array.isArray(asRecord(account.requirements).eventually_due)
      ? asRecord(account.requirements).eventually_due
      : [],
    pastDue: Array.isArray(asRecord(account.requirements).past_due)
      ? asRecord(account.requirements).past_due
      : [],
    disabledReason: cleanText(asRecord(account.requirements).disabled_reason, 120),
  };
  const db = await getMongoDb();
  await db
    .collection("profiles")
    .updateOne(
      { stripeConnectAccountId: accountId },
      { $set: { stripeConnect: status, updatedAt: new Date() } },
    );
  await deleteCacheByPrefix("profiles:uid:");
  return { ok: true };
}

export async function POST(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Webhook icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  let event;
  try {
    const rawBody = await request.text();
    event = constructStripeWebhookEvent(
      rawBody,
      request.headers.get("stripe-signature"),
    );
  } catch (error) {
    await writeAuditLog({
      action: "stripe.webhook",
      status: "failure",
      metadata: {
        reason: error instanceof Error ? error.message : "invalid_signature",
      },
    });
    return NextResponse.json(
      { error: "Stripe webhook imzasi gecersiz." },
      { status: 401 },
    );
  }

  const object = asRecord(event.data?.object);
  let result: Record<string, unknown> = { ignored: true };
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const metadata = asRecord(object.metadata);
    const purpose = cleanText(metadata.purpose, 80);
    if (purpose === "token_purchase" || purpose === "badge_purchase") {
      result = await fulfillCheckoutSession(object, "stripe.webhook");
    }
  }
  if (event.type === "account.updated") {
    result = await applyConnectAccountUpdate(object);
  }

  if (result.error) {
    return NextResponse.json(
      { error: result.error },
      { status: Number(result.status) || 400 },
    );
  }
  return NextResponse.json({ ok: true, eventId: event.id, ...result });
}
