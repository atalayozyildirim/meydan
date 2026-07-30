import { NextResponse } from "next/server";
import { deleteCacheByPrefix } from "../../../../lib/cache/redis";
import { getMongoDb } from "../../../../lib/db/mongodb";
import {
  subscribeKickProviderEvents,
  type StreamProvider,
} from "../../../../lib/platformApis/platformConnections";
import {
  ensureKickChatListener,
  ensureTwitchChatListener,
} from "../../../../lib/providerChatRuntime/providerChatRuntime";
import { verifyAuthToken } from "../../../../lib/server/serverAuth";

function cleanProvider(value: unknown): StreamProvider | "" {
  return value === "twitch" || value === "kick" ? value : "";
}

function cleanEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 320) : "";
}

export async function POST(request: Request) {
  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { uid } = auth;
  const body = (await request.json().catch(() => null)) as {
    tempKey?: string;
  } | null;
  const tempKey = body?.tempKey?.trim();

  if (!tempKey) {
    return NextResponse.json({ error: "Anahtar (tempKey) eksik." }, { status: 400 });
  }

  const db = await getMongoDb();
  const pending = await db.collection("pending_platform_connections").findOne({
    tempKey,
    $or: [{ deleteAfter: { $exists: false } }, { deleteAfter: { $gt: new Date() } }],
  });
  if (!pending) {
    return NextResponse.json(
      { error: "Gecersiz veya suresi dolmus oauth anahtari." },
      { status: 404 },
    );
  }

  const now = new Date();
  const provider = cleanProvider(pending.provider);
  if (!provider) {
    return NextResponse.json({ error: "Gecersiz platform." }, { status: 400 });
  }
  const accountEmail = cleanEmail(pending.email) || cleanEmail(auth.email);

  const connection = {
    uid,
    provider,
    providerUserId: pending.providerUserId,
    login: pending.login,
    displayName: pending.displayName,
    profileImageUrl: pending.profileImageUrl,
    scopes: pending.scopes,
    accessToken: pending.accessToken,
    refreshToken: pending.refreshToken,
    expiresAt: pending.expiresAt,
    status: "connected",
    createdAt: pending.createdAt || now,
    updatedAt: now,
  };
  const { createdAt, ...connectionSet } = connection;

  try {
    await db.collection("platform_connections").updateOne(
      { uid, provider },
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
          "creatorLinks.primaryPlatform": provider,
          [`creatorLinks.${provider}Username`]: pending.login,
          "creatorLinks.channelName": pending.displayName ?? pending.login,
          updatedAt: now,
        },
        $setOnInsert: {
          uid,
          email: accountEmail,
          displayName: pending.displayName ?? pending.login ?? "Meydan",
          photoURL: pending.profileImageUrl ?? "",
          role: "user",
          verificationStatus: "not_started",
          isVerifiedAlevi: false,
          isBanned: false,
          tokenBalance: 0,
          fireBalance: 0,
          createdAt: now,
        },
      },
      { upsert: true },
    );

    await db.collection("pending_platform_connections").deleteOne({ _id: pending._id });
  } catch (caught) {
    console.error("confirm pending platform connection failed", caught);
    return NextResponse.json(
      { error: "Platform bağlantısı tamamlanamadı." },
      { status: 500 },
    );
  }

  await deleteCacheByPrefix(`creator:${uid}:`);
  await deleteCacheByPrefix(`profiles:uid:${uid}`);

  if (provider === "twitch") {
    void ensureTwitchChatListener(uid).catch(() => null);
  }
  if (provider === "kick") {
    void ensureKickChatListener(uid).catch(() => null);
    void subscribeKickProviderEvents(uid).catch(() => null);
  }

  return NextResponse.json({ ok: true });
}
