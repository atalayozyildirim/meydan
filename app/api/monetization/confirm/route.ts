import { NextResponse } from "next/server";
import { fulfillCheckoutSession } from "../../../../lib/payment/paymentFulfillment";
import { retrieveStripeCheckoutSession } from "../../../../lib/payment/stripe";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../../lib/security";
import { verifyAuthRequest } from "../../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 180) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const uid = cleanText(body?.uid, 120);
  const sessionId = cleanText(body?.sessionId, 180);
  if (!uid || !sessionId) {
    return NextResponse.json(
      { error: "Kullanıcı ve ödeme session bilgisi gerekli." },
      { status: 400 },
    );
  }

  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const rateLimited = checkRateLimit({
    key: `monetization-confirm:${getClientIp(request)}:${uid}`,
    limit: 12,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  let session;
  try {
    session = await retrieveStripeCheckoutSession(sessionId);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Stripe ödeme durumu doğrulanamadı.",
      },
      { status: 502 },
    );
  }

  const metadata = asRecord(session.metadata);
  const sessionUid =
    cleanText(metadata.uid, 120) || cleanText(session.client_reference_id, 120);
  if (sessionUid !== uid) {
    return NextResponse.json(
      { error: "Ödeme bu kullanıcı hesabına ait değil." },
      { status: 403 },
    );
  }

  const result = await fulfillCheckoutSession(
    session as unknown as Record<string, unknown>,
    "stripe.confirm",
  );
  if ("error" in result && result.error) {
    const { error, ...rest } = result;
    return NextResponse.json(
      { error, ...rest },
      { status: Number(result.status) || 400 },
    );
  }

  return NextResponse.json({ ok: true, ...result });
}
