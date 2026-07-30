"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Award, CheckCircle2, Medal, Radio, Sparkles, Trophy, Vote } from "lucide-react";
import { use, useEffect, useMemo, useRef, useState } from "react";

type StudioQuizSnapshot = {
  id: string;
  publicPath: string;
  creatorId: string;
  platform: string;
  question: string;
  correctOptionId?: string;
  status: "open" | "closed";
  options: Array<{ id: string; label: string; votes: number }>;
  totalVotes: number;
  votersCount: number;
  durationSeconds?: number;
  autoCloseAt?: number;
  leaderboard?: Array<{
    viewerName: string;
    optionId: string;
    correct?: boolean;
    score?: number;
    answeredAt: number;
  }>;
  updatedAt: number;
  lastVote?: {
    viewerName: string;
    optionId: string;
    correct?: boolean;
    score?: number;
    votedAt: number;
  };
};

type StudioRealtimeEvent = {
  type?: string;
  quiz?: StudioQuizSnapshot | null;
};

type QuizPageParams = { quizId: string };

export default function StudioQuizPublicPage({
  params,
}: {
  params: Promise<QuizPageParams>;
}) {
  const resolvedParams = use(params);
  const quizId = resolvedParams.quizId;
  const [activeQuizId, setActiveQuizId] = useState(quizId);
  const [quiz, setQuiz] = useState<StudioQuizSnapshot | null>(null);
  const [error, setError] = useState("");
  const socketRef = useRef<WebSocket | null>(null);

  function redactOpenQuiz(snapshot: StudioQuizSnapshot) {
    if (snapshot.status === "closed") return snapshot;
    return {
      ...snapshot,
      correctOptionId: undefined,
      leaderboard: snapshot.leaderboard?.map(
        ({ correct: _correct, ...item }) => item,
      ),
      lastVote: snapshot.lastVote
        ? {
            viewerName: snapshot.lastVote.viewerName,
            optionId: snapshot.lastVote.optionId,
            votedAt: snapshot.lastVote.votedAt,
          }
        : undefined,
    };
  }

  function loadLocalQuizFallback() {
    try {
      const raw = window.localStorage.getItem(`meydan:studio-quiz:${activeQuizId}`);
      if (!raw) return false;
      const cached = JSON.parse(raw) as StudioQuizSnapshot;
      if (cached?.id !== activeQuizId) return false;
      setQuiz(redactOpenQuiz(cached));
      setError("");
      return true;
    } catch {
      return false;
    }
  }

  async function loadQuiz() {
    try {
      const response = await fetch(
        `/api/studio-quiz/public?quizId=${encodeURIComponent(activeQuizId)}`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("Quiz bulunamadı veya süresi doldu.");
      const payload = (await response.json()) as { quiz?: StudioQuizSnapshot | null };
      setQuiz((current) =>
        payload.quiz
          ? {
              ...redactOpenQuiz(payload.quiz),
              correctOptionId:
                payload.quiz.status === "closed"
                  ? (payload.quiz.correctOptionId ?? current?.correctOptionId)
                  : undefined,
            }
          : null,
      );
      setError("");
    } catch (caught) {
      if (!loadLocalQuizFallback()) {
        setError(caught instanceof Error ? caught.message : "Quiz yüklenemedi.");
      }
    }
  }

  useEffect(() => {
    void loadQuiz();
    const interval = window.setInterval(() => void loadQuiz(), 5000);
    return () => window.clearInterval(interval);
  }, [activeQuizId]);

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(
      `${protocol}//${window.location.host}/ws?channel=studio`,
    );
    socketRef.current = socket;

    socket.addEventListener("message", (event) => {
      const payload = (JSON.parse(String(event.data)) ?? {}) as StudioRealtimeEvent;
      if (payload.type !== "studio:quiz-event" || !payload.quiz) return;
      const isCurrentQuiz = payload.quiz.id === activeQuizId;
      const isSameQuizFlow =
        quiz?.creatorId &&
        payload.quiz.creatorId === quiz.creatorId &&
        payload.quiz.platform === quiz.platform;
      if (!isCurrentQuiz && !isSameQuizFlow) return;
      if (!isCurrentQuiz && payload.quiz.publicPath) {
        window.history.replaceState(null, "", payload.quiz.publicPath);
        setActiveQuizId(payload.quiz.id);
      }
      setQuiz((current) =>
        payload.quiz
          ? {
              ...redactOpenQuiz(payload.quiz),
              correctOptionId:
                payload.quiz.status === "closed"
                  ? (payload.quiz.correctOptionId ?? current?.correctOptionId)
                  : undefined,
            }
          : null,
      );
      setError("");
    });

    return () => {
      socketRef.current = null;
      socket.close();
    };
  }, [activeQuizId, quiz]);

  const winningId = useMemo(() => {
    if (!quiz?.options.length) return "";
    const max = Math.max(...quiz.options.map((option) => option.votes));
    return quiz.options.find((option) => option.votes === max && max > 0)?.id ?? "";
  }, [quiz?.options]);
  const totalVotes = Math.max(0, quiz?.totalVotes ?? 0);
  const commandText = quiz?.options
    .map((_option, index) => `${index + 1}/${String.fromCharCode(65 + index)}`)
    .join(" · ");
  const leaderboard = quiz?.leaderboard ?? [];
  const topScores = leaderboard.slice(0, 10);
  const showLeaderboard = leaderboard.length > 0;

  return (
    <main className="studio-quiz-public">
      <div className="studio-quiz-public-shell">
        <AnimatePresence mode="wait">
          {!quiz && (
            <motion.section
              key="empty"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.98 }}
              className="studio-quiz-public-card waiting"
            >
              <p className="studio-quiz-public-eyebrow">
                <Sparkles aria-hidden="true" /> Meydan Quiz
              </p>
              <h1>{error || "Quiz bekleniyor"}</h1>
              <p>Studio’dan oluşturulan canlı quiz burada otomatik açılır.</p>
            </motion.section>
          )}

          {quiz && quiz.status === "closed" && (
            <motion.section
              key="closed"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.98 }}
              className="studio-quiz-public-card studio-quiz-results-card"
            >
              <div className="studio-quiz-results-head">
                <div>
                  <p className="studio-quiz-public-eyebrow">
                    <Trophy aria-hidden="true" /> Quiz kapandı
                  </p>
                  <h1>Final sıralaması</h1>
                </div>
                <div className="studio-quiz-results-stat">
                  <Vote aria-hidden="true" />
                  <strong>{totalVotes}</strong>
                  <span>katılım</span>
                </div>
              </div>

              {topScores.length > 0 ? (
                <section className="studio-quiz-results-ranking">
                  {topScores.map((item, index) => (
                    <motion.article
                      key={`${item.viewerName}-${item.answeredAt}`}
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.04 }}
                      className={index < 3 ? "podium" : undefined}
                    >
                      <span>
                        {index < 3 ? <Medal aria-hidden="true" /> : null}#{index + 1}
                      </span>
                      <strong>{item.viewerName}</strong>
                      <small>
                        {item.score ?? 0}p
                        {item.correct ? <CheckCircle2 aria-hidden="true" /> : null}
                      </small>
                    </motion.article>
                  ))}
                </section>
              ) : (
                <p className="studio-quiz-public-last">Bu quizde puan alan yok.</p>
              )}

              <section className="studio-quiz-results-answer">
                <div>
                  <p className="studio-quiz-public-eyebrow">
                    <CheckCircle2 aria-hidden="true" /> Doğru cevap
                  </p>
                  <strong>
                    {quiz.options.find((option) => option.id === quiz.correctOptionId)
                      ?.label ?? "Açıklanmadı"}
                  </strong>
                </div>
                <div>
                  <p className="studio-quiz-public-eyebrow">
                    <Award aria-hidden="true" /> Puanlama
                  </p>
                  <strong>Doğru cevap +3 puan</strong>
                </div>
              </section>
            </motion.section>
          )}

          {quiz && quiz.status === "open" && (
            <motion.section
              key={quiz.id}
              initial={{ opacity: 0, x: 40, filter: "blur(8px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -40, filter: "blur(8px)" }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="studio-quiz-public-card"
            >
              <div className="studio-quiz-public-topline">
                <span>
                  <Radio aria-hidden="true" /> Canlı oylama
                </span>
                <strong>Chat: {commandText}</strong>
              </div>

              <div className="studio-quiz-public-question">
                <div>
                  <p className="studio-quiz-public-eyebrow">
                    {quiz.platform.toLocaleUpperCase("tr-TR")} Quiz
                  </p>
                  <h1>{quiz.question}</h1>
                </div>
                <div className="studio-quiz-public-votes">
                  <Vote aria-hidden="true" />
                  <strong>{totalVotes}</strong>
                  <span>oy</span>
                </div>
              </div>

              <div className="studio-quiz-public-options">
                {quiz.options.map((option, index) => {
                  const percent = totalVotes
                    ? Math.round((option.votes / totalVotes) * 100)
                    : 0;
                  const winning = winningId === option.id;
                  const correct =
                    quiz.status === "closed" && quiz.correctOptionId === option.id;
                  return (
                    <motion.div
                      className={`studio-quiz-public-option${winning ? " winning" : ""}${correct ? " correct" : ""}`}
                      key={option.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <i style={{ width: `${percent}%` }} aria-hidden="true" />
                      <div>
                        <span>
                          {index + 1} / {String.fromCharCode(65 + index)}
                          {correct ? " · doğru cevap" : ""}
                        </span>
                        <strong>{option.label}</strong>
                      </div>
                      <b>
                        {percent}% <small>{option.votes} oy</small>
                      </b>
                    </motion.div>
                  );
                })}
              </div>

              {quiz.lastVote && (
                <motion.p
                  key={`${quiz.lastVote.viewerName}-${quiz.lastVote.votedAt}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="studio-quiz-public-last"
                >
                  Son oy: {quiz.lastVote.viewerName} → {quiz.lastVote.optionId}
                </motion.p>
              )}

              {showLeaderboard && (
                <section className="studio-quiz-public-leaderboard">
                  <div>
                    <p className="studio-quiz-public-eyebrow">
                      <Award aria-hidden="true" /> Leadership
                    </p>
                    <strong>Toplam puan sıralaması</strong>
                  </div>
                  {leaderboard.slice(0, 8).map((item, index) => (
                    <article key={`${item.viewerName}-${item.answeredAt}`}>
                      <span>#{index + 1}</span>
                      <strong>{item.viewerName}</strong>
                      <small>
                        {item.score}p
                        {item.correct ? (
                          <>
                            {" "}
                            <CheckCircle2 aria-hidden="true" />
                          </>
                        ) : null}
                      </small>
                    </article>
                  ))}
                </section>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
