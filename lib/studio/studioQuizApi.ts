import { writeAuditLog } from "../admin/auditLog";
import {
  checkRateLimit,
  getClientIp,
  rejectCrossSiteMutation,
  rejectSuspiciousRequest,
} from "../security";
import { cleanPlainText } from "../security/xss";
import { cleanCreatorId, requireStudioAccess } from "./studioAccess";
import {
  clearStudioQuiz,
  closeStudioQuiz,
  createStudioQuiz,
  deleteStoredStudioQuiz,
  getStoredStudioQuiz,
  getStoredStudioQuizById,
  getStudioQuiz,
  getStudioQuizById,
  normalizeQuizPlatform,
  persistStudioQuiz,
  serializeStudioQuiz,
} from "./studioQuizState";
import { emitStudioEvent } from "./studioRealtime";

function cleanText(value: unknown, maxLength = 160) {
  return cleanPlainText(value, maxLength);
}

type QueuedQuiz = {
  question: unknown;
  options: unknown[];
  correctOptionId: unknown;
  durationSeconds: unknown;
  createdBy: string;
};

const globalForQuizFlow = globalThis as typeof globalThis & {
  __meydanStudioQuizTimers?: Map<string, ReturnType<typeof setTimeout>>;
  __meydanStudioQuizQueue?: Map<string, QueuedQuiz[] | QueuedQuiz>;
};

const quizTimers =
  globalForQuizFlow.__meydanStudioQuizTimers ??
  new Map<string, ReturnType<typeof setTimeout>>();
const quizQueue =
  globalForQuizFlow.__meydanStudioQuizQueue ??
  new Map<string, QueuedQuiz[] | QueuedQuiz>();

globalForQuizFlow.__meydanStudioQuizTimers = quizTimers;
globalForQuizFlow.__meydanStudioQuizQueue = quizQueue;

function quizFlowKey(creatorId: string, platform: string) {
  return `${creatorId}:${platform}`;
}

function readQueuedQuizzes(creatorId: string, platform: string) {
  const value = quizQueue.get(quizFlowKey(creatorId, platform));
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function queueSummary(creatorId: string, platform: string) {
  const items = readQueuedQuizzes(creatorId, platform);
  return {
    queuedCount: items.length,
    queuedQuestions: items
      .map((item) => cleanText(item.question, 220))
      .filter(Boolean)
      .slice(0, 8),
  };
}

function emitQuizChange(creatorId: string, platform: string) {
  emitStudioEvent({
    type: "studio:quiz-event",
    creatorId,
    platform,
    // Public realtime payload does not reveal the correct answer while the quiz is open.
    quiz: serializeStudioQuiz(getStudioQuiz(creatorId, platform)),
    createdAt: new Date().toISOString(),
  });
}

async function startQueuedQuiz(creatorId: string, platform: string) {
  const key = quizFlowKey(creatorId, platform);
  const queue = readQueuedQuizzes(creatorId, platform);
  const queued = queue[0];
  if (!queued) return null;
  const remaining = queue.slice(1);
  if (remaining.length) quizQueue.set(key, remaining);
  else quizQueue.delete(key);
  const quiz = createStudioQuiz({
    creatorId,
    platform,
    question: queued.question,
    options: queued.options,
    correctOptionId: queued.correctOptionId,
    createdBy: queued.createdBy,
    durationSeconds: queued.durationSeconds,
  });
  await persistStudioQuiz(quiz).catch(() => null);
  scheduleQuizTimer(quiz.creatorId, quiz.platform, quiz.autoCloseAt);
  emitQuizChange(quiz.creatorId, quiz.platform);
  return quiz;
}

function scheduleQuizTimer(creatorId: string, platform: string, autoCloseAt?: number) {
  const key = quizFlowKey(creatorId, platform);
  const existing = quizTimers.get(key);
  if (existing) clearTimeout(existing);
  quizTimers.delete(key);
  if (!autoCloseAt) return;

  const delay = Math.max(0, autoCloseAt - Date.now());
  const timer = setTimeout(async () => {
    quizTimers.delete(key);
    const quiz = getStudioQuiz(creatorId, platform);
    if (!quiz || quiz.status !== "open" || quiz.autoCloseAt !== autoCloseAt) {
      return;
    }
    const closed = closeStudioQuiz(creatorId, platform);
    await persistStudioQuiz(closed).catch(() => null);
    emitQuizChange(creatorId, platform);
    await startQueuedQuiz(creatorId, platform);
  }, delay);
  quizTimers.set(key, timer);
}

export async function handleStudioQuizPublicRequest(request: Request) {
  const quizId = cleanText(new URL(request.url).searchParams.get("quizId"), 80);
  const quiz =
    getStudioQuizById(quizId) ??
    (await getStoredStudioQuizById(quizId).catch(() => null));
  const snapshot = serializeStudioQuiz(quiz);

  if (!snapshot) {
    return Response.json(
      { error: "Quiz bulunamadı veya süresi doldu." },
      { status: 404 },
    );
  }

  return Response.json({ quiz: snapshot });
}

export async function handleStudioQuizRequest(request: Request) {
  if (request.method === "GET") {
    const params = new URL(request.url).searchParams;
    const creatorId = cleanCreatorId(params.get("creatorId"));
    const platform = normalizeQuizPlatform(params.get("platform"));
    const access = await requireStudioAccess(request, creatorId);
    if (!access.ok) return access.response;
    const quiz =
      getStudioQuiz(creatorId, platform) ??
      (await getStoredStudioQuiz(creatorId, platform).catch(() => null));

    return Response.json({
      quiz: serializeStudioQuiz(quiz, { includeAnswer: true }),
      canManage: access.isOwner || access.isAdmin || access.isModerator,
      ...queueSummary(creatorId, platform),
    });
  }

  if (request.method === "POST") {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const crossSite = rejectCrossSiteMutation(request);
    if (crossSite) return crossSite;
    const blocked = rejectSuspiciousRequest(request, body);
    if (blocked) return blocked;

    const creatorId = cleanCreatorId(body?.creatorId);
    const platform = normalizeQuizPlatform(body?.platform);
    const access = await requireStudioAccess(request, creatorId);
    if (!access.ok) return access.response;
    const rateLimited = checkRateLimit({
      key: `studio-quiz:create:${creatorId}:${access.uid}:${getClientIp(request)}`,
      limit: 10,
      windowMs: 60_000,
    });
    if (rateLimited) return rateLimited;

    try {
      if (body?.queueOnly === true) {
        const question = cleanText(body?.question, 220);
        const options = Array.isArray(body?.options)
          ? body.options.map((option) => cleanText(option, 120)).filter(Boolean)
          : [];
        if (question.length < 3 || options.length < 2) {
          throw new Error("Sıradaki soru için soru ve en az 2 seçenek gerekli.");
        }
        const currentQueue = readQueuedQuizzes(creatorId, platform);
        quizQueue.set(quizFlowKey(creatorId, platform), [
          ...currentQueue,
          {
            question: body?.question,
            options,
            correctOptionId: body?.correctOptionId,
            durationSeconds: body?.durationSeconds,
            createdBy: access.uid,
          },
        ]);
        const current =
          getStudioQuiz(creatorId, platform) ??
          (await getStoredStudioQuiz(creatorId, platform).catch(() => null));
        return Response.json({
          ok: true,
          queued: true,
          quiz: serializeStudioQuiz(current, { includeAnswer: true }),
          ...queueSummary(creatorId, platform),
        });
      }

      const quiz = createStudioQuiz({
        creatorId,
        platform,
        question: body?.question,
        options: Array.isArray(body?.options) ? body.options : [],
        correctOptionId: body?.correctOptionId,
        createdBy: access.uid,
        durationSeconds: body?.durationSeconds,
      });
      await persistStudioQuiz(quiz).catch(() => null);
      scheduleQuizTimer(creatorId, platform, quiz.autoCloseAt);
      emitQuizChange(creatorId, platform);
      await writeAuditLog({
        action: "studio_quiz.create",
        status: "success",
        actorId: access.uid,
        targetId: creatorId,
        request,
        metadata: {
          platform,
          optionsCount: quiz.options.length,
          correctOptionId: quiz.correctOptionId,
        },
      });
      return Response.json({
        ok: true,
        quiz: serializeStudioQuiz(quiz, { includeAnswer: true }),
        ...queueSummary(creatorId, platform),
      });
    } catch (error) {
      return Response.json(
        {
          error: error instanceof Error ? error.message : "Quiz oluşturulamadı.",
        },
        { status: 400 },
      );
    }
  }
  // ah ah çisem ah
  if (request.method === "PATCH") {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const crossSite = rejectCrossSiteMutation(request);
    if (crossSite) return crossSite;
    const blocked = rejectSuspiciousRequest(request, body);
    if (blocked) return blocked;

    const creatorId = cleanCreatorId(body?.creatorId);
    const platform = normalizeQuizPlatform(body?.platform);
    const action = cleanText(body?.action, 40);
    const access = await requireStudioAccess(request, creatorId);
    if (!access.ok) return access.response;
    const rateLimited = checkRateLimit({
      key: `studio-quiz:${action}:${creatorId}:${access.uid}:${getClientIp(request)}`,
      limit: 20,
      windowMs: 60_000,
    });
    if (rateLimited) return rateLimited;

    let quiz =
      getStudioQuiz(creatorId, platform) ??
      (await getStoredStudioQuiz(creatorId, platform).catch(() => null));
    if (action === "close") quiz = closeStudioQuiz(creatorId, platform);
    if (action === "clear") quiz = clearStudioQuiz(creatorId, platform);
    if (action === "advance") {
      quiz = await startQueuedQuiz(creatorId, platform);
      if (!quiz) {
        quiz = createStudioQuiz({
          creatorId,
          platform,
          question: body?.question,
          options: Array.isArray(body?.options) ? body.options : [],
          correctOptionId: body?.correctOptionId,
          createdBy: access.uid,
          durationSeconds: body?.durationSeconds,
        });
        await persistStudioQuiz(quiz).catch(() => null);
        scheduleQuizTimer(creatorId, platform, quiz.autoCloseAt);
      }
    }
    if (!["close", "clear", "advance"].includes(action)) {
      return Response.json({ error: "Geçersiz quiz işlemi." }, { status: 400 });
    }

    emitQuizChange(creatorId, platform);
    if (action === "clear") {
      quizQueue.delete(quizFlowKey(creatorId, platform));
      await deleteStoredStudioQuiz(creatorId, platform).catch(() => null);
    } else if (action !== "advance") {
      await persistStudioQuiz(quiz).catch(() => null);
    }
    await writeAuditLog({
      action: `studio_quiz.${action}`,
      status: "success",
      actorId: access.uid,
      targetId: creatorId,
      request,
      metadata: { platform },
    });

    return Response.json({
      ok: true,
      quiz:
        action === "clear" ? null : serializeStudioQuiz(quiz, { includeAnswer: true }),
      ...queueSummary(creatorId, platform),
    });
  }

  return Response.json({ error: "Desteklenmeyen quiz isteği." }, { status: 405 });
}
