import { randomUUID } from "node:crypto";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { cleanPlainText } from "../security/xss";
import type { StreamEventPlatform } from "../server/streamEvents";

export type StudioQuizStatus = "open" | "closed";

export type StudioQuizOption = {
  id: string;
  label: string;
  votes: number;
};

export type StudioQuizVote = {
  viewerName: string;
  viewerKey: string;
  optionId: string;
  correct: boolean;
  score: number;
  votedAt: number;
};

export type StudioQuizParticipant = {
  viewerName: string;
  viewerKey: string;
  optionId: string;
  correct: boolean;
  score: number;
  answeredAt: number;
};

export type StudioQuiz = {
  id: string;
  publicPath: string;
  creatorId: string;
  platform: StreamEventPlatform;
  question: string;
  correctOptionId: string;
  options: StudioQuizOption[];
  status: StudioQuizStatus;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  durationSeconds?: number;
  autoCloseAt?: number;
  closedAt?: number;
  voters: Map<string, StudioQuizVote>;
  participants: Map<string, StudioQuizParticipant>;
  lastVote?: StudioQuizVote;
};

export type StudioQuizSnapshot = Omit<
  StudioQuiz,
  "correctOptionId" | "voters" | "participants" | "lastVote"
> & {
  correctOptionId?: string;
  votersCount: number;
  totalVotes: number;
  leaderboard: Array<
    Omit<StudioQuizParticipant, "viewerKey" | "correct" | "score"> & {
      correct?: boolean;
      score?: number;
    }
  >;
  lastVote?: Omit<StudioQuizVote, "viewerKey" | "correct" | "score"> & {
    correct?: boolean;
    score?: number;
  };
};

type StudioQuizRuntime = {
  quizzes: Map<string, StudioQuiz>;
  lastPruneAt: number;
};

type StoredStudioQuiz = Omit<StudioQuiz, "voters" | "participants"> & {
  key: string;
  voters: StudioQuizVote[];
  participants: StudioQuizParticipant[];
  deleteAfter?: Date;
};

const QUIZ_MAX_OPTIONS = 6;
const QUIZ_MAX_VOTERS = 50_000;
const QUIZ_TTL_MS = 6 * 60 * 60 * 1000;
const QUIZ_MAX_RUNTIME_ITEMS = 300;
const QUIZ_DELETE_AFTER_DAYS = Math.max(
  1,
  Math.min(30, Math.floor(Number(process.env.STUDIO_QUIZ_DELETE_AFTER_DAYS ?? 7))),
);

const globalForStudioQuiz = globalThis as typeof globalThis & {
  __meydanStudioQuizRuntime?: StudioQuizRuntime;
};

const runtime = globalForStudioQuiz.__meydanStudioQuizRuntime ?? {
  quizzes: new Map<string, StudioQuiz>(),
  lastPruneAt: 0,
};

globalForStudioQuiz.__meydanStudioQuizRuntime = runtime;

function cleanText(value: unknown, maxLength = 240) {
  return cleanPlainText(value, maxLength);
}

export function normalizeQuizPlatform(value: unknown): StreamEventPlatform {
  return cleanText(value, 24).toLowerCase() === "twitch" ? "twitch" : "kick";
}

function quizKey(creatorId: string, platform: StreamEventPlatform) {
  return `${creatorId}:${platform}`;
}

function storeRuntimeQuiz(quiz: StudioQuiz) {
  runtime.quizzes.set(quizKey(quiz.creatorId, quiz.platform), quiz);
}

function serializeStoredQuiz(quiz: StudioQuiz): StoredStudioQuiz {
  const closedAt = quiz.closedAt ?? (quiz.status === "closed" ? quiz.updatedAt : 0);
  return {
    ...quiz,
    key: quizKey(quiz.creatorId, quiz.platform),
    voters: [...quiz.voters.values()],
    participants: [...quiz.participants.values()],
    deleteAfter:
      quiz.status === "closed" && closedAt ? getQuizDeleteAfter(closedAt) : undefined,
  };
}

function getQuizDeleteAfter(timestamp: number) {
  return new Date(timestamp + QUIZ_DELETE_AFTER_DAYS * 24 * 60 * 60 * 1000);
}

function hydrateStoredQuiz(stored: StoredStudioQuiz | null | undefined) {
  if (!stored) return null;
  const quiz: StudioQuiz = {
    ...stored,
    voters: new Map((stored.voters ?? []).map((vote) => [vote.viewerKey, vote])),
    participants: new Map(
      (stored.participants ?? []).map((participant) => [
        participant.viewerKey,
        participant,
      ]),
    ),
  };
  storeRuntimeQuiz(quiz);
  return quiz;
}

export async function persistStudioQuiz(quiz: StudioQuiz | null | undefined) {
  if (!quiz || !hasMongoConfig()) return;
  const db = await getMongoDb();
  const stored = serializeStoredQuiz(quiz);
  const collection = db.collection<StoredStudioQuiz>("studio_quizzes");
  await db.collection<StoredStudioQuiz>("studio_quizzes").updateOne(
    { id: quiz.id },
    {
      $set: stored,
      ...(stored.deleteAfter ? {} : { $unset: { deleteAfter: "" } }),
    },
    { upsert: true },
  );
  if (quiz.status === "open") {
    const endedAt = Date.now();
    await collection.updateMany(
      { key: stored.key, id: { $ne: quiz.id }, status: "open" },
      {
        $set: {
          status: "closed",
          closedAt: endedAt,
          updatedAt: endedAt,
          deleteAfter: getQuizDeleteAfter(endedAt),
        },
      },
    );
  }
}

export async function deleteStoredStudioQuiz(
  creatorId: string,
  platformInput: unknown,
) {
  if (!hasMongoConfig()) return;
  const platform = normalizeQuizPlatform(platformInput);
  const db = await getMongoDb();
  await db.collection<StoredStudioQuiz>("studio_quizzes").deleteMany({
    key: quizKey(cleanText(creatorId, 160), platform),
  });
}

export async function getStoredStudioQuiz(creatorId: string, platformInput: unknown) {
  if (!hasMongoConfig()) return null;
  const platform = normalizeQuizPlatform(platformInput);
  const db = await getMongoDb();
  const stored = await db
    .collection<StoredStudioQuiz>("studio_quizzes")
    .findOne(
      { key: quizKey(cleanText(creatorId, 160), platform) },
      { sort: { updatedAt: -1 } },
    );
  return hydrateStoredQuiz(stored);
}

export async function getStoredStudioQuizById(quizIdInput: unknown) {
  if (!hasMongoConfig()) return null;
  const quizId = cleanText(quizIdInput, 80).replace(/[^a-zA-Z0-9_-]/g, "");
  if (!quizId) return null;
  const db = await getMongoDb();
  const stored = await db
    .collection<StoredStudioQuiz>("studio_quizzes")
    .findOne({ id: quizId });
  return hydrateStoredQuiz(stored);
}

function createPublicQuizId() {
  return randomUUID().replace(/-/g, "").slice(0, 14);
}

function normalizeViewerKey(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function normalizeVoteText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s!._-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function optionLetter(index: number) {
  return String.fromCharCode(97 + index);
}

function pruneOldQuizzes() {
  const now = Date.now();
  if (
    runtime.quizzes.size < QUIZ_MAX_RUNTIME_ITEMS &&
    now - runtime.lastPruneAt < 60_000
  ) {
    return;
  }
  runtime.lastPruneAt = now;
  for (const [key, quiz] of runtime.quizzes) {
    if (now - quiz.updatedAt > QUIZ_TTL_MS) runtime.quizzes.delete(key);
  }
  while (runtime.quizzes.size > QUIZ_MAX_RUNTIME_ITEMS) {
    const oldest = [...runtime.quizzes.entries()].sort(
      (first, second) => first[1].updatedAt - second[1].updatedAt,
    )[0];
    if (!oldest) break;
    runtime.quizzes.delete(oldest[0]);
  }
}

function parseVoteOptionId(message: string, quiz: StudioQuiz) {
  const normalized = normalizeVoteText(message);
  if (!normalized) return "";
  const tokens = normalized.replace(/^!+/, "").split(/\s+/);
  const firstMeaningful =
    tokens[0] === "oy" ||
    tokens[0] === "vote" ||
    tokens[0] === "cevap" ||
    tokens[0] === "answer"
      ? tokens[1]
      : tokens[0];
  if (!firstMeaningful) return "";

  const byNumber = Number(firstMeaningful);
  if (Number.isInteger(byNumber) && byNumber >= 1 && byNumber <= quiz.options.length) {
    return String(byNumber);
  }

  const letterIndex =
    firstMeaningful.length === 1 ? firstMeaningful.charCodeAt(0) - 97 : -1;
  if (letterIndex >= 0 && letterIndex < quiz.options.length) {
    return String(letterIndex + 1);
  }

  const byLabel = quiz.options.find(
    (option) => normalizeVoteText(option.label) === normalized,
  );
  return byLabel?.id ?? "";
}

function buildLeaderboard(quiz: StudioQuiz) {
  return [...quiz.participants.values()]
    .sort((first, second) => {
      if (second.score !== first.score) return second.score - first.score;
      if (first.answeredAt !== second.answeredAt)
        return first.answeredAt - second.answeredAt;
      return first.viewerName.localeCompare(second.viewerName, "tr");
    })
    .slice(0, 50)
    .map(({ viewerKey: _viewerKey, ...item }) => item);
}

export function serializeStudioQuiz(
  quiz: StudioQuiz | null | undefined,
  options: { includeAnswer?: boolean } = {},
): StudioQuizSnapshot | null {
  if (!quiz) return null;
  const totalVotes = quiz.options.reduce((sum, option) => sum + option.votes, 0);
  const includeAnswer = options.includeAnswer || quiz.status === "closed";
  const leaderboard = buildLeaderboard(quiz).map((item) => {
    if (includeAnswer) return item;
    const { correct: _correct, ...safeItem } = item;
    return safeItem;
  });
  return {
    id: quiz.id,
    publicPath: quiz.publicPath,
    creatorId: quiz.creatorId,
    platform: quiz.platform,
    question: quiz.question,
    correctOptionId: includeAnswer ? quiz.correctOptionId : undefined,
    options: quiz.options.map((option, index) => ({
      ...option,
      label: option.label || `${optionLetter(index).toUpperCase()} seçeneği`,
    })),
    status: quiz.status,
    createdBy: quiz.createdBy,
    createdAt: quiz.createdAt,
    updatedAt: quiz.updatedAt,
    closedAt: quiz.closedAt,
    votersCount: quiz.voters.size,
    totalVotes,
    durationSeconds: quiz.durationSeconds,
    autoCloseAt: quiz.autoCloseAt,
    leaderboard,
    lastVote: quiz.lastVote
      ? includeAnswer
        ? {
            viewerName: quiz.lastVote.viewerName,
            optionId: quiz.lastVote.optionId,
            correct: quiz.lastVote.correct,
            score: quiz.lastVote.score,
            votedAt: quiz.lastVote.votedAt,
          }
        : {
            viewerName: quiz.lastVote.viewerName,
            optionId: quiz.lastVote.optionId,
            votedAt: quiz.lastVote.votedAt,
          }
      : undefined,
  };
}

export function getStudioQuiz(creatorId: string, platformInput: unknown) {
  pruneOldQuizzes();
  const platform = normalizeQuizPlatform(platformInput);
  return runtime.quizzes.get(quizKey(creatorId, platform)) ?? null;
}

export function getStudioQuizById(quizIdInput: unknown) {
  pruneOldQuizzes();
  const quizId = cleanText(quizIdInput, 80).replace(/[^a-zA-Z0-9_-]/g, "");
  if (!quizId) return null;
  for (const quiz of runtime.quizzes.values()) {
    if (quiz.id === quizId) return quiz;
  }
  return null;
}

export function createStudioQuiz(input: {
  creatorId: string;
  platform: unknown;
  question: unknown;
  options: unknown[];
  correctOptionId?: unknown;
  createdBy: string;
  durationSeconds?: unknown;
}) {
  pruneOldQuizzes();
  const creatorId = cleanText(input.creatorId, 160);
  const question = cleanText(input.question, 220);
  const platform = normalizeQuizPlatform(input.platform);
  const optionLabels = input.options
    .map((option) => cleanText(option, 120))
    .filter(Boolean)
    .slice(0, QUIZ_MAX_OPTIONS);
  if (!creatorId || question.length < 3 || optionLabels.length < 2) {
    throw new Error("Quiz için soru ve en az 2 seçenek gerekli.");
  }

  const now = Date.now();
  const durationSeconds = Math.max(
    0,
    Math.min(600, Math.floor(Number(input.durationSeconds ?? 0))),
  );
  const quizId = createPublicQuizId();
  const previousQuiz = runtime.quizzes.get(quizKey(creatorId, platform));
  const quiz: StudioQuiz = {
    id: quizId,
    publicPath: `/quiz/${quizId}`,
    creatorId,
    platform,
    question,
    options: optionLabels.map((label, index) => ({
      id: String(index + 1),
      label,
      votes: 0,
    })),
    correctOptionId: cleanText(input.correctOptionId, 12) || "1",
    status: "open",
    createdBy: cleanText(input.createdBy, 160),
    createdAt: now,
    updatedAt: now,
    durationSeconds: durationSeconds || undefined,
    autoCloseAt: durationSeconds ? now + durationSeconds * 1000 : undefined,
    voters: new Map(),
    participants: previousQuiz
      ? new Map(
          [...previousQuiz.participants.entries()].map(([key, participant]) => [
            key,
            { ...participant },
          ]),
        )
      : new Map(),
  };
  if (!quiz.options.some((option) => option.id === quiz.correctOptionId)) {
    quiz.correctOptionId = quiz.options[0]?.id ?? "1";
  }

  storeRuntimeQuiz(quiz);
  return quiz;
}

export function closeStudioQuiz(creatorId: string, platformInput: unknown) {
  const quiz = getStudioQuiz(creatorId, platformInput);
  if (!quiz) return null;
  quiz.status = "closed";
  quiz.closedAt = Date.now();
  quiz.updatedAt = quiz.closedAt;
  return quiz;
}

export function clearStudioQuiz(creatorId: string, platformInput: unknown) {
  const platform = normalizeQuizPlatform(platformInput);
  const quiz = runtime.quizzes.get(quizKey(creatorId, platform)) ?? null;
  runtime.quizzes.delete(quizKey(creatorId, platform));
  return quiz;
}

export function recordStudioQuizVote(input: {
  creatorId: string;
  platform: unknown;
  viewerName: string;
  message: string;
}) {
  const quiz = getStudioQuiz(input.creatorId, input.platform);
  if (!quiz || quiz.status !== "open") {
    return {
      accepted: false as const,
      duplicate: false as const,
      quiz: serializeStudioQuiz(quiz),
    };
  }

  const optionId = parseVoteOptionId(input.message, quiz);
  const option = quiz.options.find((item) => item.id === optionId);
  if (!option) {
    return {
      accepted: false as const,
      duplicate: false as const,
      quiz: serializeStudioQuiz(quiz),
    };
  }

  const viewerName = cleanText(input.viewerName, 120);
  const viewerKey = normalizeViewerKey(viewerName);
  if (!viewerKey) {
    return {
      accepted: false as const,
      duplicate: false as const,
      quiz: serializeStudioQuiz(quiz),
    };
  }
  if (quiz.voters.has(viewerKey)) {
    return {
      accepted: false as const,
      duplicate: true as const,
      optionId,
      quiz: serializeStudioQuiz(quiz),
    };
  }
  if (quiz.voters.size >= QUIZ_MAX_VOTERS) {
    return {
      accepted: false as const,
      duplicate: false as const,
      blockedReason: "vote_limit",
      quiz: serializeStudioQuiz(quiz),
    };
  }

  const votedAt = Date.now();
  const correct = optionId === quiz.correctOptionId;
  const roundScore = correct ? 3 : 0;
  const previousParticipant = quiz.participants.get(viewerKey);
  const score = (previousParticipant?.score ?? 0) + roundScore;
  const vote = { viewerName, viewerKey, optionId, correct, score, votedAt };
  const participant = {
    viewerName,
    viewerKey,
    optionId,
    correct,
    score,
    answeredAt: votedAt,
  };
  option.votes += 1;
  quiz.voters.set(viewerKey, vote);
  quiz.participants.set(viewerKey, participant);
  quiz.lastVote = vote;
  quiz.updatedAt = votedAt;
  void persistStudioQuiz(quiz).catch(() => null);

  return {
    accepted: true as const,
    duplicate: false as const,
    optionId,
    quiz: serializeStudioQuiz(quiz),
  };
}
