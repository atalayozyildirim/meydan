import { ObjectId } from "mongodb";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { deleteCacheByPrefix } from "../cache/redis";
import { getMongoDb } from "../db/mongodb";
import {
  decryptSensitiveText,
  encryptSensitiveText,
  type EncryptedText,
} from "../util/encryption";
import { publicOriginFromRequest } from "./../security/requestOrigin";

export type StreamProvider = "twitch" | "kick";

export type PlatformConnection = {
  _id?: ObjectId;
  uid: string;
  provider: StreamProvider;
  providerUserId: string;
  login: string;
  displayName?: string;
  profileImageUrl?: string;
  chatroomId?: string;
  kickChannelId?: string;
  scopes: string[];
  accessToken: EncryptedText;
  refreshToken?: EncryptedText;
  expiresAt?: Date;
  status: "connected" | "revoked" | "error";
  createdAt: Date;
  updatedAt: Date;
  eventSubscriptions?: unknown[];
  lastSubscriptionAttemptAt?: Date;
  chatRuntime?: {
    status?:
      | "resolving"
      | "connecting"
      | "subscribed"
      | "connected"
      | "reconnecting"
      | "error";
    login?: string;
    chatroomId?: string;
    kickChannelId?: string;
    channelCandidates?: string[];
    lastSubscribedChannel?: string;
    lastEvent?: string;
    lastEventAt?: Date;
    lastMessageAt?: Date;
    lastError?: string;
    updatedAt?: Date;
  };
  lastError?: string;
};

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string | string[];
  token_type?: string;
};

type ProviderProfile = {
  providerUserId: string;
  login: string;
  displayName?: string;
  profileImageUrl?: string;
  email?: string;
};

const TRANSIENT_TLS_RE =
  /tls|ssl|alert internal error|ssl3_read_bytes|econnreset|socket/i;
const TWITCH_SCOPES = [
  "chat:read",
  "user:read:email",
  "channel:read:subscriptions",
  "moderator:read:chatters",
  "moderator:read:followers",
];
const KICK_BASE_SCOPES = ["user:read", "channel:read", "channel:rewards:read"];
const KICK_EVENT_SCOPE = "events:subscribe";

function cleanText(value: unknown, maxLength = 200) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function cleanEmail(value: unknown) {
  const email = cleanText(value, 320).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

function cleanReturnPath(value: unknown) {
  const raw = cleanText(value, 500);
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "";
  return raw;
}

function uniqueScopes(scopes: string[]) {
  return Array.from(
    new Set(scopes.map((scope) => cleanText(scope, 80)).filter(Boolean)),
  );
}

function envFlagEnabled(value: unknown) {
  return /^(1|true|yes|on)$/i.test(cleanText(value, 20));
}

function kickScopes() {
  const extraScopes = cleanText(process.env.KICK_EXTRA_SCOPES, 500).split(/\s+/);
  return uniqueScopes([
    ...KICK_BASE_SCOPES,
    ...(envFlagEnabled(process.env.KICK_ENABLE_EVENT_SUBSCRIPTIONS)
      ? [KICK_EVENT_SCOPE]
      : []),
    ...extraScopes,
  ]);
}

function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

function codeChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function getProviderConfig(provider: string) {
  if (provider !== "twitch" && provider !== "kick") return null;
  if (provider === "twitch") {
    return {
      provider,
      clientId: process.env.TWITCH_CLIENT_ID?.trim() ?? "",
      clientSecret: process.env.TWITCH_CLIENT_SECRET?.trim() ?? "",
      authorizeUrl: "https://id.twitch.tv/oauth2/authorize",
      tokenUrl: "https://id.twitch.tv/oauth2/token",
      scopes: TWITCH_SCOPES,
    };
  }

  return {
    provider,
    clientId: process.env.KICK_CLIENT_ID?.trim() ?? "",
    clientSecret: process.env.KICK_CLIENT_SECRET?.trim() ?? "",
    authorizeUrl: "https://id.kick.com/oauth/authorize",
    tokenUrl: "https://id.kick.com/oauth/token",
    scopes: kickScopes(),
  };
}

export function appBaseUrl(request: Request) {
  return publicOriginFromRequest(request);
}

export function providerRedirectUri(request: Request, provider: StreamProvider) {
  const envKey = provider === "kick" ? "KICK_REDIRECT_URI" : "TWITCH_REDIRECT_URI";
  const configured = process.env[envKey]?.trim();
  if (configured) return configured;
  return `${appBaseUrl(request)}/api/platform-connections/callback`;
}

export async function createProviderAuthorizationUrl(input: {
  request: Request;
  uid?: string;
  provider: StreamProvider;
  returnTo?: string;
}) {
  const config = getProviderConfig(input.provider);
  if (!config?.clientId || !config.clientSecret) {
    throw new Error(`${input.provider} OAuth ayarlari eksik.`);
  }

  const state = randomToken(24);
  const codeVerifier = randomToken(48);
  const redirectUri = providerRedirectUri(input.request, input.provider);
  const db = await getMongoDb();
  await db.collection("platform_oauth_states").insertOne({
    uid: input.uid || "",
    provider: input.provider,
    state,
    codeVerifier,
    redirectUri,
    returnTo: cleanReturnPath(input.returnTo),
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  const url = new URL(config.authorizeUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", config.scopes.join(" "));
  url.searchParams.set("state", state);
  if (input.provider === "kick") {
    url.searchParams.set("code_challenge", codeChallenge(codeVerifier));
    url.searchParams.set("code_challenge_method", "S256");
  }
  return url;
}

async function exchangeCode(input: {
  provider: StreamProvider;
  code: string;
  redirectUri: string;
  codeVerifier?: string;
}) {
  const config = getProviderConfig(input.provider);
  if (!config?.clientId || !config.clientSecret) {
    throw new Error(`${input.provider} OAuth ayarlari eksik.`);
  }
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code: input.code,
    redirect_uri: input.redirectUri,
  });
  if (input.provider === "kick" && input.codeVerifier) {
    body.set("code_verifier", input.codeVerifier);
  }

  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(config.tokenUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
          "User-Agent": "Meydan-Studio/1.0",
        },
        body,
        cache: "no-store",
      });
      break;
    } catch (caught) {
      if (
        !TRANSIENT_TLS_RE.test(
          caught instanceof Error ? caught.message : String(caught),
        )
      ) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
  }

  if (!response) {
    throw new Error(
      `${input.provider} token sunucusuna baglanilamadi. Biraz sonra tekrar dene.`,
    );
  }
  if (!response.ok) {
    const payload = await response.text().catch(() => "");
    throw new Error(
      `${input.provider} token alinamadi (${response.status}). ${payload.slice(0, 160)}`,
    );
  }
  return (await response.json()) as TokenResponse;
}

async function fetchProviderProfile(
  provider: StreamProvider,
  accessToken: string,
): Promise<ProviderProfile> {
  if (provider === "twitch") {
    const clientId = process.env.TWITCH_CLIENT_ID?.trim() ?? "";
    const response = await fetch("https://api.twitch.tv/helix/users", {
      headers: {
        "Client-Id": clientId,
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Twitch kullanicisi okunamadi.");
    const payload = (await response.json()) as {
      data?: Array<{
        id?: string;
        login?: string;
        display_name?: string;
        profile_image_url?: string;
        email?: string;
      }>;
    };
    const user = payload.data?.[0];
    if (!user?.id || !user.login) throw new Error("Twitch kullanicisi bulunamadi.");
    return {
      providerUserId: user.id,
      login: user.login,
      displayName: user.display_name,
      profileImageUrl: user.profile_image_url,
      email: cleanEmail(user.email),
    };
  }

  const response = await fetch("https://api.kick.com/public/v1/users", {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Kick kullanicisi okunamadi.");
  const payload = (await response.json()) as {
    data?: Array<{
      user_id?: number | string;
      name?: string;
      email?: string;
      profile_picture?: string;
      profile_pic?: string;
    }>;
  };
  const user = payload.data?.[0];
  const providerUserId = cleanText(user?.user_id ? String(user.user_id) : "", 80);
  const login = cleanText(user?.name, 80);
  if (!providerUserId || !login) throw new Error("Kick kullanicisi bulunamadi.");
  return {
    providerUserId,
    login,
    displayName: login,
    profileImageUrl: cleanText(user?.profile_picture ?? user?.profile_pic, 600),
    email: cleanEmail(user?.email),
  };
}

export async function completeProviderAuthorization(input: {
  request: Request;
  provider: StreamProvider;
  code: string;
  state: string;
}) {
  const db = await getMongoDb();
  const stateDoc = await db.collection("platform_oauth_states").findOne({
    provider: input.provider,
    state: input.state,
    expiresAt: { $gt: new Date() },
  });
  if (!stateDoc) throw new Error("Provider baglantisi dogrulanamadi.");

  const token = await exchangeCode({
    provider: input.provider,
    code: input.code,
    redirectUri:
      cleanText(stateDoc.redirectUri, 500) ||
      providerRedirectUri(input.request, input.provider),
    codeVerifier: cleanText(stateDoc.codeVerifier, 200),
  });
  await db.collection("platform_oauth_states").deleteOne({ _id: stateDoc._id });
  const accessToken = cleanText(token.access_token, 2000);
  if (!accessToken) throw new Error("Provider access token donmedi.");

  const profile = await fetchProviderProfile(input.provider, accessToken);
  const refreshToken = cleanText(token.refresh_token, 2000);
  const grantedScopes = Array.isArray(token.scope)
    ? token.scope
    : cleanText(token.scope, 1000).split(/\s+/).filter(Boolean);
  const scopes = grantedScopes.length
    ? uniqueScopes(grantedScopes)
    : (getProviderConfig(input.provider)?.scopes ?? []);
  const now = new Date();
  const uid = cleanText(stateDoc.uid, 160);

  if (!uid) {
    const tempKey = randomToken(32);
    const secret =
      input.provider === "kick"
        ? process.env.KICK_CLIENT_SECRET?.trim()
        : process.env.TWITCH_CLIENT_SECRET?.trim();
    if (!secret) throw new Error(`${input.provider} OAuth ayarlari eksik.`);
    const hash = createHmac("sha256", secret)
      .update(`${input.provider}:${profile.providerUserId}`)
      .digest("hex");

    await db.collection("pending_platform_connections").insertOne({
      tempKey,
      provider: input.provider,
      providerUserId: profile.providerUserId,
      login: profile.login,
      email: profile.email,
      displayName: profile.displayName,
      profileImageUrl: profile.profileImageUrl,
      scopes,
      accessToken: encryptSensitiveText(accessToken),
      refreshToken: refreshToken ? encryptSensitiveText(refreshToken) : undefined,
      expiresAt: token.expires_in
        ? new Date(Date.now() + Number(token.expires_in) * 1000)
        : undefined,
      createdAt: now,
      deleteAfter: new Date(Date.now() + 10 * 60 * 1000),
    });

    return {
      uid: "",
      tempKey,
      provider: input.provider,
      login: profile.login,
      providerUserId: profile.providerUserId,
      hash,
      email: profile.email || "",
      displayName: profile.displayName || profile.login,
      profileImageUrl: profile.profileImageUrl || "",
      returnTo: cleanReturnPath(stateDoc.returnTo),
    };
  }

  const connection: Omit<PlatformConnection, "_id"> = {
    uid,
    provider: input.provider,
    providerUserId: profile.providerUserId,
    login: profile.login,
    displayName: profile.displayName,
    profileImageUrl: profile.profileImageUrl,
    scopes,
    accessToken: encryptSensitiveText(accessToken),
    refreshToken: refreshToken ? encryptSensitiveText(refreshToken) : undefined,
    expiresAt: token.expires_in
      ? new Date(Date.now() + Number(token.expires_in) * 1000)
      : undefined,
    status: "connected",
    createdAt: now,
    updatedAt: now,
  };
  const { createdAt, ...connectionSet } = connection;

  await db.collection("platform_connections").updateOne(
    { uid, provider: input.provider },
    {
      $set: {
        ...connectionSet,
        updatedAt: now,
      },
      $setOnInsert: { createdAt },
      $unset: { lastError: "" },
    },
    { upsert: true },
  );

  await db.collection("profiles").updateOne(
    { uid },
    {
      $set: {
        "creatorLinks.primaryPlatform": input.provider,
        [`creatorLinks.${input.provider}Username`]: profile.login,
        "creatorLinks.channelName": profile.displayName ?? profile.login,
        updatedAt: now,
      },
    },
  );
  await deleteCacheByPrefix(`creator:${uid}:`);
  await deleteCacheByPrefix(`profiles:uid:${uid}`);
  return {
    uid,
    provider: input.provider,
    login: profile.login,
    returnTo: cleanReturnPath(stateDoc.returnTo),
  };
}

export async function findProviderForOAuthState(state: string) {
  const db = await getMongoDb();
  const stateDoc = await db.collection("platform_oauth_states").findOne(
    {
      state,
      expiresAt: { $gt: new Date() },
    },
    { projection: { provider: 1 } },
  );
  const provider = cleanText(stateDoc?.provider, 20);
  return provider === "twitch" || provider === "kick" ? provider : "";
}

export async function listPlatformConnections(uid: string) {
  const db = await getMongoDb();
  const rows = await db
    .collection<PlatformConnection>("platform_connections")
    .find(
      { uid, status: "connected" },
      { projection: { accessToken: 0, refreshToken: 0 } },
    )
    .sort({ updatedAt: -1 })
    .toArray();
  return rows.map((row) => ({
    provider: row.provider,
    providerUserId: row.providerUserId,
    login: row.login,
    displayName: row.displayName,
    profileImageUrl: row.profileImageUrl,
    scopes: row.scopes,
    expiresAt: row.expiresAt?.toISOString(),
    updatedAt: row.updatedAt?.toISOString(),
    eventSubscriptions: row.eventSubscriptions,
    lastSubscriptionAttemptAt: row.lastSubscriptionAttemptAt?.toISOString(),
    chatRuntime: row.chatRuntime
      ? {
          ...row.chatRuntime,
          updatedAt: row.chatRuntime.updatedAt?.toISOString(),
          lastEventAt: row.chatRuntime.lastEventAt?.toISOString(),
          lastMessageAt: row.chatRuntime.lastMessageAt?.toISOString(),
        }
      : undefined,
    lastError: row.lastError,
  }));
}

export async function getConnectedProvider(uid: string, provider: StreamProvider) {
  const db = await getMongoDb();
  return db.collection<PlatformConnection>("platform_connections").findOne({
    uid,
    provider,
    status: "connected",
  });
}

export async function subscribeKickProviderEvents(uid: string) {
  const connection = await getConnectedProvider(uid, "kick");
  if (!connection) return false;
  if (!connection.scopes.includes(KICK_EVENT_SCOPE)) return false;

  const db = await getMongoDb();
  await db.collection("platform_connections").updateOne(
    { uid, provider: "kick" },
    {
      $set: { lastSubscriptionAttemptAt: new Date(), updatedAt: new Date() },
    },
  );

  const token = await getValidProviderAccessToken(connection);
  const response = await fetch("https://api.kick.com/public/v1/events/subscriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      broadcaster_user_id: Number(connection.providerUserId),
      method: "webhook",
      events: [
        { name: "chat.message.sent", version: 1 },
        { name: "channel.followed", version: 1 },
        { name: "channel.subscription.new", version: 1 },
        { name: "channel.subscription.renewal", version: 1 },
        { name: "channel.subscription.gifts", version: 1 },
        { name: "livestream.status.updated", version: 1 },
        { name: "kicks.gifted", version: 1 },
      ],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    const message = errorText.trim() || `HTTP ${response.status}`;
    await db.collection("platform_connections").updateOne(
      { uid, provider: "kick" },
      {
        $set: {
          lastError: `Kick event subscription failed: ${message.slice(0, 240)}`,
          updatedAt: new Date(),
        },
      },
    );
    return false;
  }

  const payload = (await response.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  await db.collection("platform_connections").updateOne(
    { uid, provider: "kick" },
    {
      $set: {
        eventSubscriptions: payload?.data ?? [],
        updatedAt: new Date(),
      },
      $unset: { lastError: "" },
    },
  );
  return true;
}

export function kickConnectionHasEventSubscription(
  connection: PlatformConnection | null | undefined,
) {
  const subscriptions = connection?.eventSubscriptions;
  return Array.isArray(subscriptions) && subscriptions.length > 0;
}

export function shouldRetryKickEventSubscription(
  connection: PlatformConnection | null | undefined,
) {
  if (!connection) return false;
  if (kickConnectionHasEventSubscription(connection)) return false;
  const lastAttempt = connection.lastSubscriptionAttemptAt;
  if (!(lastAttempt instanceof Date)) return true;
  return Date.now() - lastAttempt.getTime() > 5 * 60 * 1000;
}

export function decryptConnectionAccessToken(
  connection: Pick<PlatformConnection, "accessToken">,
) {
  return decryptSensitiveText(connection.accessToken);
}

export async function getValidProviderAccessToken(connection: PlatformConnection) {
  const expiresAt = connection.expiresAt?.getTime();
  if (!expiresAt || expiresAt > Date.now() + 90_000 || !connection.refreshToken) {
    return decryptConnectionAccessToken(connection);
  }

  const refreshToken = decryptSensitiveText(connection.refreshToken);
  if (!refreshToken) return decryptConnectionAccessToken(connection);
  const config = getProviderConfig(connection.provider);
  if (!config?.clientId || !config.clientSecret) {
    return decryptConnectionAccessToken(connection);
  }

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: config.clientId,
    client_secret: config.clientSecret,
  });

  const response = await fetch(config.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      "User-Agent": "Meydan-Studio/1.0",
    },
    body,
    cache: "no-store",
  }).catch(() => null);
  if (!response?.ok) {
    return decryptConnectionAccessToken(connection);
  }

  const token = (await response.json().catch(() => null)) as TokenResponse | null;
  const accessToken = cleanText(token?.access_token, 2000);
  if (!accessToken) return decryptConnectionAccessToken(connection);
  const nextRefreshToken = cleanText(token?.refresh_token, 2000);
  const scopes = Array.isArray(token?.scope)
    ? token.scope
    : cleanText(token?.scope, 1000).split(/\s+/).filter(Boolean);
  const now = new Date();
  const expires =
    token?.expires_in && Number(token.expires_in) > 0
      ? new Date(Date.now() + Number(token.expires_in) * 1000)
      : connection.expiresAt;

  await getMongoDb()
    .then((db) =>
      db.collection("platform_connections").updateOne(
        { uid: connection.uid, provider: connection.provider },
        {
          $set: {
            accessToken: encryptSensitiveText(accessToken),
            ...(nextRefreshToken
              ? { refreshToken: encryptSensitiveText(nextRefreshToken) }
              : {}),
            ...(scopes.length ? { scopes: uniqueScopes(scopes) } : {}),
            ...(expires ? { expiresAt: expires } : {}),
            updatedAt: now,
          },
          $unset: { lastError: "" },
        },
      ),
    )
    .catch(() => null);

  return accessToken;
}

export async function disconnectProvider(uid: string, provider: StreamProvider) {
  const db = await getMongoDb();
  await db
    .collection("platform_connections")
    .updateOne(
      { uid, provider },
      { $set: { status: "revoked", updatedAt: new Date() } },
    );
  await deleteCacheByPrefix(`creator:${uid}:`);
}
