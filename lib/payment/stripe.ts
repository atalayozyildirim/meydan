import crypto from "node:crypto";

type StripeRequestValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | StripeRequestValue[]
  | { [key: string]: StripeRequestValue };

export type StripeCheckoutSession = {
  id: string;
  url?: string;
  amount_total?: number;
  currency?: string;
  payment_status?: string;
  client_reference_id?: string;
  metadata?: Record<string, string>;
};

export type StripeConnectAccount = {
  id: string;
  charges_enabled?: boolean;
  payouts_enabled?: boolean;
  details_submitted?: boolean;
  requirements?: {
    currently_due?: string[];
    eventually_due?: string[];
    past_due?: string[];
    disabled_reason?: string;
  };
};

export type StripeWebhookEvent = {
  id: string;
  type: string;
  data?: {
    object?: Record<string, unknown>;
  };
};

export class StripeApiError extends Error {
  status: number;
  code?: string;
  type?: string;
  docUrl?: string;

  constructor(input: {
    message: string;
    status: number;
    code?: string;
    type?: string;
    docUrl?: string;
  }) {
    super(input.message);
    this.name = "StripeApiError";
    this.status = input.status;
    this.code = input.code;
    this.type = input.type;
    this.docUrl = input.docUrl;
  }
}

const STRIPE_API_BASE = "https://api.stripe.com/v1";
const WEBHOOK_TOLERANCE_SECONDS = 300;

function stripeSecretKey() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("STRIPE_SECRET_KEY eksik.");
  if (/^pk_(test|live)_/.test(key)) {
    throw new Error(
      "STRIPE_SECRET_KEY publishable key degil secret key olmali: sk_test_... veya sk_live_...",
    );
  }
  if (/^k_(test|live)_/.test(key)) {
    throw new Error(
      "STRIPE_SECRET_KEY eksik/hatali gorunuyor; deger sk_test_... veya sk_live_... ile baslamali.",
    );
  }
  if (!/^(sk|rk)_(test|live)_/.test(key)) {
    throw new Error(
      "STRIPE_SECRET_KEY gecersiz gorunuyor; Stripe Dashboard'dan secret key kopyalanmali.",
    );
  }
  return key;
}

function stripeConnectCountry() {
  const country = process.env.STRIPE_CONNECT_COUNTRY?.trim().toUpperCase();
  return country && /^[A-Z]{2}$/.test(country) ? country : undefined;
}

function envFlag(value?: string) {
  return /^(1|true|yes|on)$/i.test(value?.trim() ?? "");
}

function stripeConnectCapabilities() {
  const capabilities: Record<string, StripeRequestValue> = {
    transfers: { requested: true },
  };
  if (envFlag(process.env.STRIPE_CONNECT_CARD_PAYMENTS)) {
    capabilities.card_payments = { requested: true };
  }
  return capabilities;
}

function appendFormValue(
  params: URLSearchParams,
  key: string,
  value: StripeRequestValue,
) {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => appendFormValue(params, `${key}[${index}]`, item));
    return;
  }
  if (typeof value === "object") {
    Object.entries(value).forEach(([childKey, childValue]) =>
      appendFormValue(params, `${key}[${childKey}]`, childValue),
    );
    return;
  }
  params.append(key, String(value));
}

function toStripeForm(body: Record<string, StripeRequestValue>) {
  const params = new URLSearchParams();
  Object.entries(body).forEach(([key, value]) => appendFormValue(params, key, value));
  return params;
}

async function stripeRequest<T>(
  method: "GET" | "POST",
  path: string,
  body?: Record<string, StripeRequestValue>,
  idempotencyKey?: string,
) {
  const response = await fetch(`${STRIPE_API_BASE}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${stripeSecretKey()}`,
      ...(method === "POST"
        ? { "content-type": "application/x-www-form-urlencoded" }
        : {}),
      ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
    },
    body: method === "POST" && body ? toStripeForm(body) : undefined,
  });
  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string; code?: string; type?: string; doc_url?: string } }
    | T
    | null;
  if (!response.ok) {
    const errorPayload =
      payload && typeof payload === "object"
        ? (payload as {
            error?: {
              message?: string;
              code?: string;
              type?: string;
              doc_url?: string;
            };
          })
        : null;
    const message = errorPayload?.error?.message
      ? errorPayload.error.message
      : "Stripe istegi basarisiz.";
    throw new StripeApiError({
      message,
      status: response.status,
      code: errorPayload?.error?.code,
      type: errorPayload?.error?.type,
      docUrl: errorPayload?.error?.doc_url,
    });
  }
  return payload as T;
}

export function normalizeStripeCurrency(value?: string) {
  const currency = (value || process.env.STRIPE_DEFAULT_CURRENCY || "try")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z]/g, "");
  return currency || "try";
}

export function amountToMinorUnits(amount: number) {
  if (!Number.isFinite(amount)) return 0;
  return Math.max(0, Math.floor(amount * 100));
}

export async function createStripeCheckoutSession(input: {
  successUrl: string;
  cancelUrl: string;
  clientReferenceId: string;
  lineItem: {
    name: string;
    description?: string;
    amountMinor: number;
    currency: string;
    quantity?: number;
  };
  metadata: Record<string, string | number | boolean | undefined>;
  idempotencyKey: string;
}) {
  const metadata = Object.fromEntries(
    Object.entries(input.metadata).map(([key, value]) => [
      key,
      value === undefined ? "" : String(value),
    ]),
  );
  return stripeRequest<StripeCheckoutSession>(
    "POST",
    "/checkout/sessions",
    {
      mode: "payment",
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      client_reference_id: input.clientReferenceId,
      line_items: [
        {
          price_data: {
            currency: normalizeStripeCurrency(input.lineItem.currency),
            product_data: {
              name: input.lineItem.name,
              description: input.lineItem.description,
            },
            unit_amount: Math.max(1, Math.floor(input.lineItem.amountMinor)),
          },
          quantity: input.lineItem.quantity ?? 1,
        },
      ],
      metadata,
      payment_intent_data: {
        metadata,
      },
    },
    input.idempotencyKey,
  );
}

export async function retrieveStripeCheckoutSession(sessionId: string) {
  return stripeRequest<StripeCheckoutSession>(
    "GET",
    `/checkout/sessions/${encodeURIComponent(sessionId)}`,
  );
}

export async function createStripeExpressAccount(input: {
  email?: string;
  userId: string;
  displayName?: string;
  idempotencyKey: string;
}) {
  return stripeRequest<StripeConnectAccount>(
    "POST",
    "/accounts",
    {
      type: "express",
      country: stripeConnectCountry(),
      email: input.email,
      business_type: "individual",
      business_profile: {
        name: input.displayName || "Meydan Creator",
        product_description:
          "Creator support, fan engagement, and streaming community payouts.",
        url: process.env.NEXT_PUBLIC_SITE_URL || "https://meydan.world",
      },
      capabilities: stripeConnectCapabilities(),
      metadata: {
        userId: input.userId,
      },
    },
    input.idempotencyKey,
  );
}

export async function createStripeAccountLink(input: {
  accountId: string;
  refreshUrl: string;
  returnUrl: string;
}) {
  return stripeRequest<{ url: string }>("POST", "/account_links", {
    account: input.accountId,
    refresh_url: input.refreshUrl,
    return_url: input.returnUrl,
    type: "account_onboarding",
    collection_options: { fields: "eventually_due" },
  });
}

export async function retrieveStripeAccount(accountId: string) {
  return stripeRequest<StripeConnectAccount>(
    "GET",
    `/accounts/${encodeURIComponent(accountId)}`,
  );
}

export async function createStripeTransfer(input: {
  amountMinor: number;
  currency: string;
  destinationAccountId: string;
  metadata: Record<string, string | number | boolean | undefined>;
  idempotencyKey: string;
}) {
  const metadata = Object.fromEntries(
    Object.entries(input.metadata).map(([key, value]) => [
      key,
      value === undefined ? "" : String(value),
    ]),
  );
  return stripeRequest<{ id: string }>(
    "POST",
    "/transfers",
    {
      amount: Math.max(1, Math.floor(input.amountMinor)),
      currency: normalizeStripeCurrency(input.currency),
      destination: input.destinationAccountId,
      metadata,
    },
    input.idempotencyKey,
  );
}

function safeEqual(a: string, b: string) {
  const first = Buffer.from(a);
  const second = Buffer.from(b);
  return first.length === second.length && crypto.timingSafeEqual(first, second);
}

export function constructStripeWebhookEvent(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret = process.env.STRIPE_WEBHOOK_SECRET,
) {
  const cleanWebhookSecret = webhookSecret?.trim();
  if (!cleanWebhookSecret) throw new Error("STRIPE_WEBHOOK_SECRET eksik.");
  if (!/^whsec_/.test(cleanWebhookSecret)) {
    throw new Error(
      "STRIPE_WEBHOOK_SECRET webhook signing secret olmali: whsec_... ile baslamali.",
    );
  }
  if (!signatureHeader) throw new Error("Stripe imzasi eksik.");

  const parts = signatureHeader
    .split(",")
    .reduce<Record<string, string[]>>((acc, part) => {
      const [key, value] = part.split("=");
      if (!key || !value) return acc;
      acc[key] = [...(acc[key] ?? []), value];
      return acc;
    }, {});
  const timestamp = Number(parts.t?.[0]);
  const signatures = parts.v1 ?? [];
  if (!timestamp || signatures.length === 0) throw new Error("Stripe imzasi gecersiz.");
  if (Math.abs(Date.now() / 1000 - timestamp) > WEBHOOK_TOLERANCE_SECONDS) {
    throw new Error("Stripe webhook zaman damgasi gecersiz.");
  }

  const expected = crypto
    .createHmac("sha256", cleanWebhookSecret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
  if (!signatures.some((signature) => safeEqual(signature, expected))) {
    throw new Error("Stripe webhook imzasi dogrulanamadi.");
  }

  return JSON.parse(rawBody) as StripeWebhookEvent;
}
