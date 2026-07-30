import { deleteCacheByPrefix } from "../cache/redis";
import { getMongoDb } from "../db/mongodb";
import {
  checkFingerprintLimit,
  detectBotSignals,
  extractSafeHttpUrls,
} from "../security";
import {
  normalizeStreamPlatform,
  type StreamEventPlatform,
} from "../server/streamEvents";
import { recordStudioLiveMessage } from "../studio/studioLiveState";
import { recordStudioQuizVote } from "../studio/studioQuizState";
import { emitStudioEvent } from "../studio/studioRealtime";

export type KickChatMessage = {
  id?: string;
  viewerName: string;
  message: string;
  createdAt?: Date;
};

const GIVEAWAY_ENTRY_WRITE_LIMIT = 50000;

export function cleanText(value: unknown, maxLength = 240) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function parseKickCommand(message: string) {
  const text = message.trim();
  if (!text.startsWith("!")) return { command: "", args: [] as string[] };
  const [command, ...args] = text.slice(1).split(/\s+/);
  return { command: command.toLocaleLowerCase("tr-TR"), args };
}

export function normalizeGiveawayText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/i̇/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function messageMatchesGiveawayKeyword(
  message: string,
  command: string,
  keyword: string,
) {
  const normalizedKeyword = normalizeGiveawayText(keyword.replace(/^!+/, "").trim());
  if (!normalizedKeyword) return false;
  const haystack = normalizeGiveawayText(`${message} ${command ? `!${command}` : ""}`);
  return haystack
    .split(/\s+/)
    .map((token) => token.replace(/^!+/, "").replace(/[^\p{L}\p{N}_-]/gu, ""))
    .some((token) => token === normalizedKeyword);
}

async function addOpenGiveawayEntry(input: {
  creatorId: string;
  platform: StreamEventPlatform;
  viewerName: string;
  message: string;
  command: string;
  createdAt: Date;
}) {
  const db = await getMongoDb();
  const giveawayCollection = db.collection<{
    keyword?: string;
    entries?: Array<{
      viewerName?: string;
      viewerKey?: string;
      joinedAt?: string;
    }>;
  }>("studio_giveaways");
  const giveaways = await giveawayCollection
    .find(
      { creatorId: input.creatorId, platform: input.platform, status: "open" },
      { projection: { keyword: 1 } },
    )
    .sort({ createdAt: -1 })
    .limit(3)
    .toArray();

  for (const giveaway of giveaways) {
    const keyword = cleanText(giveaway.keyword, 40) || "cekilis";
    if (!messageMatchesGiveawayKeyword(input.message, input.command, keyword)) continue;

    const viewerKey = input.viewerName.toLocaleLowerCase("tr-TR");
    const nextEntry = {
      viewerName: input.viewerName,
      viewerKey,
      joinedAt: input.createdAt.toISOString(),
    };
    const update = await giveawayCollection.updateOne(
      {
        _id: giveaway._id,
        status: "open",
        $expr: {
          $lt: [{ $size: { $ifNull: ["$entries", []] } }, GIVEAWAY_ENTRY_WRITE_LIMIT],
        },
        entries: {
          $not: {
            $elemMatch: {
              $or: [{ viewerKey }, { viewerName: input.viewerName }],
            },
          },
        },
      },
      {
        $push: { entries: nextEntry },
        $set: { updatedAt: new Date() },
      },
    );
    if (update.modifiedCount > 0) {
      await deleteCacheByPrefix(`creator:${input.creatorId}:`);
      return { giveawayId: giveaway._id?.toString(), added: true };
    }
    return { giveawayId: giveaway._id?.toString(), added: false };
  }

  return null;
}

export function extractKickLinks(message: string) {
  return extractSafeHttpUrls(message).safe;
}

export async function saveKickChatMessage(input: {
  creatorId: string;
  kickChannel: string;
  viewerName: string;
  message: string;
  externalId?: string;
  createdAt?: Date;
  platform?: string;
  eventType?: string;
  giftCount?: number;
  giftAmount?: number;
  viewerCount?: number;
}) {
  const parsed = parseKickCommand(input.message);
  const linkAnalysis = extractSafeHttpUrls(input.message);
  const links = linkAnalysis.safe;
  const createdAt = input.createdAt ?? new Date();

  const platform: StreamEventPlatform = normalizeStreamPlatform(
    input.platform ?? "kick",
  );
  const repeatBlock = checkFingerprintLimit({
    scope: `studio-chat:${input.creatorId}:${platform}`,
    actor: input.viewerName.toLocaleLowerCase("tr-TR"),
    value: input.message,
    limit: parsed.command ? 4 : 3,
    windowMs: 30_000,
  });
  const botSignals = detectBotSignals({
    text: input.message,
    urlsCount: links.length + linkAnalysis.blocked.length,
    blockedUrlsCount: linkAnalysis.blocked.length,
  });

  // Chat ingest public bir yüzeye bağlı; tekrar/flood veya tehlikeli URL varsa Studio verisine yazmadan düşürüyoruz.
  if (repeatBlock || botSignals.length >= 2) {
    return {
      parsed,
      links: [],
      blockedLinks: linkAnalysis.blocked,
      giveawayEntry: null,
      quizVote: null,
      blocked: true,
      botSignals: repeatBlock ? ["repeated_content", ...botSignals] : botSignals,
    };
  }

  recordStudioLiveMessage({
    creatorId: input.creatorId,
    platform,
    kickChannel: input.kickChannel,
    viewerName: input.viewerName,
    message: input.message,
    command: parsed.command || undefined,
    eventType: input.eventType,
    giftCount:
      typeof input.giftCount === "number" ? Math.max(0, input.giftCount) : undefined,
    giftAmount:
      typeof input.giftAmount === "number" ? Math.max(0, input.giftAmount) : undefined,
    viewerCount:
      typeof input.viewerCount === "number"
        ? Math.max(0, input.viewerCount)
        : undefined,
    createdAt,
  });

  const giveawayEntry = await addOpenGiveawayEntry({
    creatorId: input.creatorId,
    platform,
    viewerName: input.viewerName,
    message: input.message,
    command: parsed.command,
    createdAt,
  });
  const quizVote = recordStudioQuizVote({
    creatorId: input.creatorId,
    platform,
    viewerName: input.viewerName,
    message: input.message,
  });
  if (quizVote.accepted) {
    emitStudioEvent({
      type: "studio:quiz-event",
      creatorId: input.creatorId,
      platform,
      quiz: quizVote.quiz,
      createdAt: createdAt.toISOString(),
    });
  }

  await deleteCacheByPrefix(`creator:${input.creatorId}:`);
  emitStudioEvent({
    type: "studio:stream-event",
    creatorId: input.creatorId,
    platform,
    hasLinks: links.length > 0,
    giveawayChanged: Boolean(giveawayEntry?.added),
    quizChanged: quizVote.accepted,
    createdAt: createdAt.toISOString(),
  });
  return {
    parsed,
    links,
    blockedLinks: linkAnalysis.blocked,
    giveawayEntry,
    quizVote,
    blocked: false,
    botSignals,
  };
}
