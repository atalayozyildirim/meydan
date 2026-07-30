import type {
  BoostConfig,
  BoostTarget,
  BadgeProduct,
  FireSummary,
  FireTransactionItem,
  OwnedCommunity,
  PlatformConnectionItem,
  StripeConnectState,
  TokenPackage,
  WalletData,
} from "./types";

type ApiErrorPayload = {
  error?: string;
  detail?: string;
  code?: string;
};

async function readJson<T>(response: Response) {
  return (await response.json().catch(() => null)) as T | null;
}

function jsonHeaders(token?: string) {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function authHeaders(token?: string) {
  return token ? { Authorization: `Bearer ${token}` } : undefined;
}

function throwApiError(payload: ApiErrorPayload | null, fallback: string): never {
  const error = new Error(payload?.error ?? fallback) as Error & { code?: string };
  error.code = payload?.code;
  throw error;
}

export async function fetchPlatformConnections(input: { uid: string; token?: string }) {
  const response = await fetch(
    `/api/platform-connections?uid=${encodeURIComponent(input.uid)}`,
    {
      cache: "no-store",
      headers: authHeaders(input.token),
    },
  );
  const payload = await readJson<{ connections?: PlatformConnectionItem[] }>(response);
  return Array.isArray(payload?.connections) ? payload.connections : [];
}

export async function fetchStripeConnect(input: { uid: string; token?: string }) {
  const response = await fetch(
    `/api/stripe/connect?uid=${encodeURIComponent(input.uid)}`,
    { cache: "no-store", headers: jsonHeaders(input.token) },
  );
  const payload = await readJson<StripeConnectState>(response);
  return response.ok && payload ? payload : null;
}

export async function fetchOwnedCommunity(uid: string) {
  const response = await fetch(
    `/api/communities?creatorId=${encodeURIComponent(uid)}&viewerId=${encodeURIComponent(uid)}`,
    { cache: "no-store" },
  );
  const payload = await readJson<{ community?: OwnedCommunity | null }>(response);
  return response.ok && payload?.community ? payload.community : null;
}

export async function fetchWalletData(input: {
  uid: string;
  token?: string;
}): Promise<WalletData> {
  const [walletResponse, fireResponse, identityResponse] = await Promise.all([
    fetch(`/api/monetization?uid=${encodeURIComponent(input.uid)}`, {
      headers: authHeaders(input.token),
    }),
    fetch(`/api/fire?uid=${encodeURIComponent(input.uid)}`, {
      headers: authHeaders(input.token),
    }),
    fetch(`/api/identity-verifications?uid=${encodeURIComponent(input.uid)}`, {
      headers: authHeaders(input.token),
    }),
  ]);

  const walletData = await readJson<{
    walletId?: string;
    packages?: TokenPackage[];
    badges?: BadgeProduct[];
    boost?: BoostConfig;
    boostTargets?: Record<BoostTarget, { active: boolean; expiresAt?: string }>;
  }>(walletResponse);
  const fireData = await readJson<{
    summary?: FireSummary;
    transactions?: FireTransactionItem[];
  }>(fireResponse);
  const identityData = await readJson<{
    request?: { status?: string } | null;
  }>(identityResponse);

  return {
    walletId:
      walletResponse.ok && typeof walletData?.walletId === "string"
        ? walletData.walletId
        : "",
    tokenPackages:
      walletResponse.ok && Array.isArray(walletData?.packages)
        ? walletData.packages
        : [],
    badgeProducts:
      walletResponse.ok && Array.isArray(walletData?.badges) ? walletData.badges : [],
    boost: walletResponse.ok ? walletData?.boost : undefined,
    boostTargets:
      walletResponse.ok && walletData?.boostTargets ? walletData.boostTargets : undefined,
    fireSummary:
      fireResponse.ok && fireData?.summary
        ? fireData.summary
        : {
            sentFire: 0,
            receivedFire: 0,
            withdrawnFire: 0,
          },
    fireTransactions:
      fireResponse.ok && Array.isArray(fireData?.transactions)
        ? fireData.transactions
        : [],
    identityStatus: identityResponse.ok ? (identityData?.request?.status ?? "") : "",
  };
}

export async function createStripeConnectOnboarding(input: {
  uid: string;
  email?: string | null;
  displayName: string;
  token?: string;
}) {
  const response = await fetch("/api/stripe/connect", {
    method: "POST",
    headers: jsonHeaders(input.token),
    body: JSON.stringify({
      uid: input.uid,
      email: input.email,
      displayName: input.displayName,
    }),
  });
  const payload = await readJson<
    ApiErrorPayload & {
      onboardingUrl?: string;
    }
  >(response);
  if (!response.ok || !payload?.onboardingUrl) {
    throw payload;
  }
  return payload.onboardingUrl;
}

export async function purchaseTokenPackage(input: {
  uid: string;
  displayName: string;
  packageId: string;
  token?: string;
}) {
  const response = await fetch("/api/monetization", {
    method: "POST",
    headers: jsonHeaders(input.token),
    body: JSON.stringify({
      action: "purchase_tokens",
      packageId: input.packageId,
      uid: input.uid,
      displayName: input.displayName,
    }),
  });
  const payload = await readJson<
    ApiErrorPayload & {
      receipt?: string;
      checkoutUrl?: string;
    }
  >(response);
  if (!response.ok) {
    throwApiError(payload, "Satin alim basarisiz.");
  }
  return payload;
}

export async function confirmPaymentSession(input: {
  uid: string;
  sessionId: string;
  token?: string;
}) {
  const response = await fetch("/api/monetization/confirm", {
    method: "POST",
    headers: jsonHeaders(input.token),
    body: JSON.stringify({
      uid: input.uid,
      sessionId: input.sessionId,
    }),
  });
  const payload = await readJson<
    ApiErrorPayload & {
      ok?: boolean;
      pending?: boolean;
      duplicate?: boolean;
      type?: "tokens" | "badge";
      tokens?: number;
      badgeName?: string;
    }
  >(response);
  if (!response.ok) {
    throw new Error(payload?.error ?? "Ödeme doğrulanamadı.");
  }
  return payload ?? {};
}

export async function requestWithdrawal(input: {
  uid: string;
  displayName: string;
  amount: number;
  token?: string;
}) {
  const response = await fetch("/api/monetization", {
    method: "POST",
    headers: jsonHeaders(input.token),
    body: JSON.stringify({
      action: "request_withdrawal",
      uid: input.uid,
      displayName: input.displayName,
      amount: input.amount,
    }),
  });
  const payload = await readJson<ApiErrorPayload & { receipt?: string }>(response);
  if (!response.ok) {
    throwApiError(payload, "Cekim talebi alinamadi.");
  }
  return payload;
}

export async function submitCreatorVerification(input: {
  uid: string;
  displayName: string;
  phoneNumber: string;
  creatorLinks: {
    primaryPlatform: string;
    kickUsername: string;
    twitchUsername: string;
    youtubeUrl: string;
    note: string;
  };
  token?: string;
}) {
  const response = await fetch("/api/profiles", {
    method: "PATCH",
    headers: jsonHeaders(input.token),
    body: JSON.stringify({
      uid: input.uid,
      displayName: input.displayName,
      phoneNumber: input.phoneNumber,
      creatorLinks: input.creatorLinks,
    }),
  });
  const payload = await readJson<ApiErrorPayload>(response);
  if (!response.ok) {
    throw new Error(payload?.error ?? "Kimlik onayi tamamlanamadi.");
  }
  return payload;
}

export async function activateCommunityBoost(input: {
  uid: string;
  displayName: string;
  target?: BoostTarget;
  token?: string;
}) {
  const response = await fetch("/api/monetization", {
    method: "POST",
    headers: jsonHeaders(input.token),
    body: JSON.stringify({
      action: "activate_boost",
      uid: input.uid,
      displayName: input.displayName,
      target: input.target ?? "community",
    }),
  });
  const payload = await readJson<ApiErrorPayload & { receipt?: string }>(response);
  if (!response.ok) {
    throwApiError(payload, "Boost acilamadi.");
  }
  return payload;
}
