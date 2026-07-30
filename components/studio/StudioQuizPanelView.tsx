"use client";

import {
  CheckCircle2,
  ExternalLink,
  ListChecks,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useI18n } from "../../context/I18nContext";
import type { StudioQuizSnapshot } from "../../util/studio/dashboardTypes";
import { formatCount } from "../../util/studio/dashboardUtils";
import StudioGiveawayTab from "./StudioGiveawayTab";

type StudioQuizChatList = {
  items: Array<Record<string, any>>;
  total: number;
  hidden: number;
};

type StudioQuizPanelViewModel = Record<string, any> & {
  quiz: StudioQuizSnapshot | null;
  quizOptions: string[];
  visibleKickChat: StudioQuizChatList;
};

export function StudioQuizPanelView({ model }: { model: StudioQuizPanelViewModel }) {
  const { t } = useI18n();
  const {
    addQuizOption,
    canUseCreatorTools,
    createQuizFromForm,
    platform,
    queueNextQuiz,
    queuedQuizLabel,
    quiz,
    quizBusy,
    quizCorrectIndex,
    quizDurationSeconds,
    quizError,
    quizIsClosed,
    quizIsOpen,
    quizOptions,
    quizQuestion,
    quizSecondsLeft,
    quizTotalVotes,
    realtimeTick,
    removeQuizOption,
    setQuizCorrectIndex,
    setQuizDurationSeconds,
    setQuizOption,
    setQuizQuestion,
    setStatus,
    tab,
    targetCreatorId,
    updateQuizAction,
    user,
    visibleKickChat,
  } = model;
  return (
    <>
      {canUseCreatorTools && tab === "giveaway" && (
        <div className="studio-tab-panel-inner studio-scroll-panel">
          <StudioGiveawayTab
            creatorId={targetCreatorId}
            platformId={platform.id}
            platformLabel={platform.label}
            realtimeTick={realtimeTick}
            getAuthToken={() => user?.getIdToken() ?? Promise.resolve("")}
            chatMessages={visibleKickChat.items}
            onStatus={setStatus}
          />
        </div>
      )}

      {canUseCreatorTools && tab === "quiz" && (
        <div className="studio-tab-panel-inner studio-scroll-panel">
          <section className="studio-quiz-layout">
            <div className="studio-quiz-builder">
              <div className="creator-band-head">
                <div>
                  <p className="eyebrow">{t("studio.quiz.liveQuiz")}</p>
                  <h2>{t("studio.quiz.chatQuiz", { platform: platform.label })}</h2>
                </div>
                <span
                  className={`studio-giveaway-live-pill${quizIsOpen ? "" : " muted"}`}
                >
                  {quizIsOpen ? t("studio.quiz.live") : t("studio.quiz.closed")}
                </span>
              </div>

              {quizError && (
                <p className="feed-warning studio-status-inline" role="alert">
                  {quizError}
                </p>
              )}

              <label>
                {t("studio.quiz.question")}
                <input
                  className="studio-field"
                  value={quizQuestion}
                  onChange={(event) => setQuizQuestion(event.target.value)}
                  placeholder={t("studio.quiz.questionPlaceholder")}
                  maxLength={220}
                />
              </label>
              <div className="studio-quiz-options">
                {quizOptions.map((option, index) => (
                  <label key={index}>
                    {t("studio.quiz.optionLabel", { index: index + 1 })}
                    <div className="studio-quiz-option-input">
                      <input
                        className="studio-field"
                        value={option}
                        onChange={(event) => setQuizOption(index, event.target.value)}
                        placeholder={t("studio.quiz.votePlaceholder", {
                          index: index + 1,
                          letter: String.fromCharCode(65 + index),
                        })}
                        maxLength={120}
                      />
                      <button
                        className={`outline-pill${quizCorrectIndex === index ? " success" : ""}`}
                        type="button"
                        onClick={() => setQuizCorrectIndex(index)}
                      >
                        <CheckCircle2 aria-hidden="true" />
                        {quizCorrectIndex === index
                          ? t("studio.quiz.correct")
                          : t("studio.quiz.markCorrect")}
                      </button>
                      <button
                        className="outline-pill"
                        type="button"
                        disabled={quizOptions.length <= 2}
                        onClick={() => removeQuizOption(index)}
                        aria-label={t("studio.quiz.deleteOption")}
                      >
                        <XCircle aria-hidden="true" />
                      </button>
                    </div>
                  </label>
                ))}
              </div>
              <label>
                {t("studio.quiz.duration")}
                <input
                  className="studio-field"
                  type="number"
                  min={0}
                  max={600}
                  step={5}
                  value={quizDurationSeconds}
                  onChange={(event) =>
                    setQuizDurationSeconds(
                      Math.max(0, Math.min(600, Number(event.target.value) || 0)),
                    )
                  }
                />
              </label>
              <p className="studio-quiz-command">{t("studio.quiz.durationHelp")}</p>
              {queuedQuizLabel && (
                <p className="studio-quiz-last-vote">
                  {t("studio.quiz.queued", { label: queuedQuizLabel })}
                </p>
              )}
              <div className="studio-giveaway-actions">
                <button
                  className="outline-pill"
                  type="button"
                  disabled={quizOptions.length >= 6}
                  onClick={addQuizOption}
                >
                  <Plus aria-hidden="true" /> {t("studio.quiz.addOption")}
                </button>
                <button
                  className="post-button"
                  type="button"
                  disabled={quizBusy === "create" || quizIsOpen}
                  onClick={() => void createQuizFromForm()}
                >
                  <ListChecks aria-hidden="true" />
                  {quizIsOpen
                    ? t("studio.quiz.isLive")
                    : quizIsClosed
                      ? t("studio.quiz.startNext")
                      : t("studio.quiz.start")}
                </button>
                {quizIsOpen && (
                  <>
                    <button
                      className="outline-pill"
                      type="button"
                      disabled={quizBusy === "queue"}
                      onClick={() => void queueNextQuiz()}
                    >
                      <Plus aria-hidden="true" /> {t("studio.quiz.queue")}
                    </button>
                    <button
                      className="outline-pill success"
                      type="button"
                      disabled={quizBusy === "advance"}
                      onClick={() => void updateQuizAction("advance")}
                    >
                      <ListChecks aria-hidden="true" /> {t("studio.quiz.advance")}
                    </button>
                  </>
                )}
                <button
                  className="outline-pill"
                  type="button"
                  disabled={!quiz || quizBusy === "close" || !quizIsOpen}
                  onClick={() => void updateQuizAction("close")}
                >
                  {t("studio.quiz.close")}
                </button>
                <button
                  className="outline-pill danger"
                  type="button"
                  disabled={!quiz || quizBusy === "clear"}
                  onClick={() => void updateQuizAction("clear")}
                >
                  <Trash2 aria-hidden="true" />{" "}
                  {quizIsClosed ? t("studio.quiz.clearNext") : t("studio.quiz.reset")}
                </button>
              </div>
            </div>

            <aside className="studio-quiz-results">
              <div className="studio-giveaway-stat">
                <ListChecks aria-hidden="true" />
                <div>
                  <strong>{formatCount(quizTotalVotes)}</strong>
                  <span>{t("studio.quiz.uniqueVotes")}</span>
                </div>
              </div>
              {quiz ? (
                <article className="studio-quiz-live-card">
                  <p className="eyebrow">{t("studio.quiz.activeQuestion")}</p>
                  <h2>{quiz.question}</h2>
                  {quizSecondsLeft > 0 && (
                    <p className="studio-quiz-command">
                      {t("studio.quiz.autoClose")}: <strong>{quizSecondsLeft}s</strong>
                    </p>
                  )}
                  <div className="studio-quiz-result-list">
                    {quiz.options.map((option, index) => {
                      const percent = quizTotalVotes
                        ? Math.round((option.votes / quizTotalVotes) * 100)
                        : 0;
                      return (
                        <div
                          className={`studio-quiz-result-row${quiz.correctOptionId === option.id ? " correct" : ""}`}
                          key={option.id}
                        >
                          <div>
                            <span>
                              {index + 1} / {String.fromCharCode(65 + index)}
                              {quiz.correctOptionId === option.id
                                ? ` · ${t("studio.quiz.correctAnswer")}`
                                : ""}
                            </span>
                            <strong>{option.label}</strong>
                            <small>
                              {t("studio.quiz.voteCount", {
                                count: formatCount(option.votes),
                                percent,
                              })}
                            </small>
                          </div>
                          <i
                            style={{
                              width: `${percent}%`,
                              background: platform.accent,
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <p className="studio-quiz-command">
                    {t("studio.quiz.chatCommand")}: <strong>1</strong>,{" "}
                    <strong>2</strong>, <strong>!oy 1</strong> {t("studio.quiz.or")}{" "}
                    <strong>A/B</strong>
                  </p>
                  {quiz.publicPath && (
                    <div className="studio-quiz-link-row">
                      <span>{quiz.publicPath}</span>
                      <Link
                        className="outline-pill"
                        href={quiz.publicPath}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink aria-hidden="true" /> {t("common.open")}
                      </Link>
                    </div>
                  )}
                  {quiz.lastVote && (
                    <p className="studio-quiz-last-vote">
                      {t("studio.quiz.lastVote", {
                        viewer: quiz.lastVote.viewerName,
                        option: quiz.lastVote.optionId,
                        score: quiz.lastVote.score ?? 0,
                      })}
                    </p>
                  )}
                  {Boolean(quiz.leaderboard?.length) && (
                    <div className="studio-quiz-leaderboard">
                      <span>{t("studio.quiz.scoreRanking")}</span>
                      {quiz.leaderboard?.slice(0, 5).map((item, index) => (
                        <div key={item.viewerName}>
                          <strong>
                            #{index + 1} {item.viewerName}
                          </strong>
                          <small>
                            {item.score}p · {t("studio.quiz.answer")} {item.optionId}
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ) : (
                <article className="kick-link-empty studio-quiz-empty">
                  <ListChecks aria-hidden="true" />
                  <h2>{t("studio.quiz.emptyTitle")}</h2>
                  <p>{t("studio.quiz.emptyCopy")}</p>
                </article>
              )}
            </aside>
          </section>
        </div>
      )}
    </>
  );
}
