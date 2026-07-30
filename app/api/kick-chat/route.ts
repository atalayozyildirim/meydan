import { NextResponse } from "next/server";
import { createVerify } from "node:crypto";
import { writeAuditLog } from "../../../lib/admin/auditLog";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import { cleanText, saveKickChatMessage } from "../../../lib/platformApis/kickChat";
import { rejectSuspiciousRequest } from "../../../lib/security";
import { collectKickEvents } from "../../../src/modules/kick/kick.service";

type KickPublicKeyResponse = {
  data?: {
    public_key?: string;
  };
};

let cachedKickPublicKey: { value: string; expiresAt: number } | null = null;

async function getKickWebhookPublicKey() {
  const envKey = process.env.KICK_WEBHOOK_PUBLIC_KEY?.replace(/\\n/g, "\n").trim();
  if (envKey) return envKey;
  if (cachedKickPublicKey && cachedKickPublicKey.expiresAt > Date.now()) {
    return cachedKickPublicKey.value;
  }

  const response = await fetch("https://api.kick.com/public/v1/public-key", {
    cache: "no-store",
  });
  if (!response.ok) return "";
  const payload = (await response
    .json()
    .catch(() => null)) as KickPublicKeyResponse | null;
  const publicKey = payload?.data?.public_key?.trim();
  if (!publicKey) return "";

  cachedKickPublicKey = {
    value: publicKey,
    expiresAt: Date.now() + 6 * 60 * 60 * 1000,
  };
  return publicKey;
}

async function verifyKickWebhookSignature(request: Request, rawBody: string) {
  const messageId = request.headers.get("Kick-Event-Message-Id")?.trim();
  const timestamp = request.headers.get("Kick-Event-Message-Timestamp")?.trim();
  const signature = request.headers.get("Kick-Event-Signature")?.trim();
  if (!messageId || !timestamp || !signature) return false;

  const publicKey = await getKickWebhookPublicKey();
  if (!publicKey) return false;

  try {
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${messageId}.${timestamp}.${rawBody}`);
    verifier.end();
    return verifier.verify(publicKey, Buffer.from(signature, "base64"));
  } catch {
    return false;
  }
}

async function isAuthorizedKickIngest(request: Request, rawBody: string) {
  const secret = process.env.KICK_CHAT_BOT_SECRET?.trim();
  const providedSecret = request.headers.get("x-kick-bot-secret")?.trim() || "";
  if (secret && providedSecret === secret) return true;
  return verifyKickWebhookSignature(request, rawBody);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value ? (value as Record<string, unknown>) : null;
}

function firstRecord(...values: unknown[]) {
  for (const value of values) {
    const record = asRecord(value);
    if (record) return record;
  }
  return null;
}

function firstCleanText(maxLength: number, ...values: unknown[]) {
  for (const value of values) {
    const text = cleanText(value, maxLength);
    if (text) return text;
  }
  return "";
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    mongoReady: hasMongoConfig(),
    botSecretReady: Boolean(process.env.KICK_CHAT_BOT_SECRET?.trim()),
    officialKickWebhookReady: true,
    messageStorage: "transient_memory",
    acceptedAuth: ["x-kick-bot-secret", "Kick-Event-Signature"],
  });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const body = (await Promise.resolve()
    .then(() => JSON.parse(rawBody || "null"))
    .catch(() => null)) as Record<string, unknown> | null;
  const blocked = rejectSuspiciousRequest(request, body);
  if (blocked) return blocked;

  if (!(await isAuthorizedKickIngest(request, rawBody))) {
    return NextResponse.json(
      { error: "Yayin sohbeti entegrasyonu yetkisiz." },
      { status: 401 },
    );
  }
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Yayin sohbeti entegrasyonu icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const data = asRecord(body?.data);
  const event = asRecord(body?.event);
  const sender = firstRecord(
    body?.sender,
    data?.sender,
    body?.follower,
    data?.follower,
    body?.subscriber,
    data?.subscriber,
    body?.gifter,
    data?.gifter,
    body?.redeemer,
    data?.redeemer,
    data?.user,
    body?.user,
  );
  const broadcaster = firstRecord(
    body?.broadcaster,
    data?.broadcaster,
    data?.channel,
    body?.channel,
  );
  const messagePayload = firstRecord(body?.message, data?.message);

  let creatorId = firstCleanText(160, body?.creatorId, data?.creatorId);
  const viewerName = firstCleanText(
    120,
    body?.viewerName,
    data?.viewerName,
    sender?.username,
    sender?.name,
    body?.sender,
    body?.username,
    data?.username,
  );
  const rawMessage = firstCleanText(
    500,
    messagePayload?.content,
    messagePayload?.text,
    messagePayload?.message,
    body?.content,
    body?.text,
    data?.content,
    data?.text,
    typeof body?.message === "string" ? body.message : undefined,
  );
  const kickChannel = firstCleanText(
    120,
    body?.kickChannel,
    data?.kickChannel,
    broadcaster?.channel_slug,
    broadcaster?.slug,
    broadcaster?.username,
    broadcaster?.name,
    typeof body?.channel === "string" ? body.channel : undefined,
    typeof data?.channel === "string" ? data.channel : undefined,
  ).replace(/^@+/, "");
  const broadcasterUserId = firstCleanText(
    80,
    broadcaster?.user_id ? String(broadcaster.user_id) : undefined,
    broadcaster?.id ? String(broadcaster.id) : undefined,
    data?.broadcaster_user_id ? String(data.broadcaster_user_id) : undefined,
    body?.broadcaster_user_id ? String(body.broadcaster_user_id) : undefined,
  );
  const externalId = firstCleanText(
    120,
    body?.id,
    body?.messageId,
    body?.message_id,
    data?.id,
    data?.messageId,
    data?.message_id,
    messagePayload?.id,
  );
  const rawDate =
    body?.createdAt ??
    body?.created_at ??
    body?.timestamp ??
    data?.createdAt ??
    data?.created_at ??
    data?.timestamp ??
    event?.created_at;
  const createdAt = rawDate ? new Date(String(rawDate)) : undefined;
  const eventType = firstCleanText(
    80,
    body?.eventType,
    data?.eventType,
    event?.type,
    body?.type,
    request.headers.get("Kick-Event-Type"),
  );
  const message = rawMessage || eventType;
  if (!creatorId && kickChannel) {
    const db = await getMongoDb();
    const channelPattern = new RegExp(`^@?${escapeRegExp(kickChannel)}$`, "i");
    const profile = await db.collection("profiles").findOne(
      {
        "creatorLinks.kickUsername": channelPattern,
      },
      { projection: { uid: 1 } },
    );
    creatorId = cleanText(profile?.uid, 160);
  }
  if (!creatorId && broadcasterUserId) {
    const db = await getMongoDb();
    const connection = await db.collection("platform_connections").findOne(
      {
        provider: "kick",
        providerUserId: broadcasterUserId,
        status: "connected",
      },
      { projection: { uid: 1 } },
    );
    creatorId = cleanText(connection?.uid, 160);
  }
  if (!creatorId || !viewerName || !message) {
    return NextResponse.json(
      { error: "creatorId veya Kick kanali, viewerName ve message gerekli." },
      { status: 400 },
    );
  }

  const platform =
    firstCleanText(20, body?.platform, data?.platform, body?.sourcePlatform) || "kick";
  const giftCount = Number(
    body?.giftCount ?? data?.giftCount ?? body?.count ?? data?.count,
  );
  const giftAmount = Number(
    body?.giftAmount ?? data?.giftAmount ?? body?.amount ?? data?.amount,
  );
  const viewerCount = Number(
    body?.viewerCount ?? data?.viewerCount ?? body?.viewers ?? data?.viewers,
  );

  const {
    parsed,
    links,
    blockedLinks,
    giveawayEntry,
    quizVote,
    blocked: chatBlocked,
    botSignals,
  } = await saveKickChatMessage({
    creatorId,
    kickChannel,
    viewerName,
    message,
    externalId,
    createdAt: createdAt && !Number.isNaN(createdAt.getTime()) ? createdAt : undefined,
    platform,
    eventType: eventType || undefined,
    giftCount: Number.isFinite(giftCount) ? giftCount : undefined,
    giftAmount: Number.isFinite(giftAmount) ? giftAmount : undefined,
    viewerCount: Number.isFinite(viewerCount) ? viewerCount : undefined,
  });

  if (!chatBlocked) {
    await collectKickEvents({
      creatorId,
      viewerName,
      message,
      eventType: eventType || undefined,
      externalId: externalId || undefined,
      giftCount: Number.isFinite(giftCount) ? giftCount : undefined,
      giftAmount: Number.isFinite(giftAmount) ? giftAmount : undefined,
      viewerCount: Number.isFinite(viewerCount) ? viewerCount : undefined,
      createdAt: createdAt && !Number.isNaN(createdAt.getTime()) ? createdAt : new Date(),
    }).catch((error) => {
      console.error("kick analytics event failed", error);
    });
  }

  if (chatBlocked) {
    await writeAuditLog({
      action: "kick_bot.blocked",
      status: "blocked",
      actorId: viewerName,
      targetId: creatorId,
      request,
      metadata: {
        kickChannel,
        signals: botSignals,
        blockedLinksCount: blockedLinks.length,
      },
    });
    return NextResponse.json({
      ok: true,
      blocked: true,
      reason: "bot_guard",
    });
  }

  if (parsed.command || links.length) {
    await writeAuditLog({
      action: parsed.command ? "kick_bot.command" : "kick_bot.link",
      status: "success",
      actorId: viewerName,
      targetId: creatorId,
      request,
      metadata: {
        command: parsed.command,
        kickChannel,
        linksCount: links.length,
        blockedLinksCount: blockedLinks.length,
        botSignals,
      },
    });
  }

  return NextResponse.json({
    ok: true,
    mode: "bot",
    platform,
    visibleOnSite: true,
    command: parsed.command || undefined,
    links,
    blockedLinks,
    giveawayEntry,
    quizVote,
  });
}
