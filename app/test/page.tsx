"use client";

import {
  BadgeCheck,
  CircleX,
  GripVertical,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import SocialLayout from "../../components/layout/SocialLayout";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import type { BadgeDefinition } from "../../lib/badge/badges";
import {
  buildDynamicAleviQuestions,
  isAleviAnswerCorrect,
  type AleviQuestion,
} from "../../lib/aleviyiz/aleviTest";
import { getAuthErrorMessage } from "../../lib/auth/authErrors";
import { isProfileApproved } from "../../lib/security/verification";

type Interaction = {
  questionId: string;
  kind: string;
  answer: unknown;
  correct: boolean;
  durationMs: number;
  at: string;
};

type SelectableBadge = Pick<BadgeDefinition, "id" | "name" | "tone">;

function moveItem(items: string[], from: number, direction: -1 | 1) {
  const to = from + direction;
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export default function TestPage() {
  const { locale, t } = useI18n();
  const {
    logout,
    profile,
    profileError,
    refreshProfile,
    submitVerificationForReviewWithBadge,
    user,
  } = useAuth();
  const questions = useMemo(
    () => buildDynamicAleviQuestions(user?.uid ?? profile?.email ?? "", locale),
    [locale, profile?.email, user?.uid],
  );
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<unknown>("");
  const [orderValue, setOrderValue] = useState<string[]>([]);
  const [scaleValue, setScaleValue] = useState(3);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [badgeOptions, setBadgeOptions] = useState<SelectableBadge[]>([]);
  const [selectedBadgeId, setSelectedBadgeId] = useState("");
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const questionStartedAtRef = useRef(Date.now());
  const current = questions[index];
  const progress = ((index + 1) / questions.length) * 100;
  const isApproved = isProfileApproved(profile);
  const selectedBadge = badgeOptions.find((badge) => badge.id === selectedBadgeId);
  const currentAnswer =
    current?.kind === "order"
      ? orderValue.length
        ? orderValue
        : current.options
      : current?.kind === "scale"
        ? scaleValue
        : selected;

  function resetQuestionState(nextIndex: number) {
    const next = questions[nextIndex];
    setSelected("");
    setScaleValue(3);
    setOrderValue(next?.kind === "order" ? next.options : []);
    questionStartedAtRef.current = Date.now();
  }

  useEffect(() => {
    setIndex(0);
    setInteractions([]);
    setQuizCompleted(false);
    setError("");
    resetQuestionState(0);
  }, [locale, questions]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const response = await fetch("/api/app-config", { cache: "no-store" });
        const data = (await response.json().catch(() => null)) as {
          applicationBadges?: SelectableBadge[];
        } | null;
        const applicationBadges = (data?.applicationBadges ?? []).filter(
          (badge) => badge.id && badge.name && badge.id !== "admin",
        );
        const nextBadges = applicationBadges.length
          ? applicationBadges
          : [{ id: "alevi", name: "Alevi Verified", tone: "blue" as const }];
        if (!cancelled) {
          setBadgeOptions(nextBadges);
          setSelectedBadgeId((current) => current || nextBadges[0]?.id || "");
        }
      } catch {
        if (!cancelled) {
          setBadgeOptions([{ id: "alevi", name: "Alevi Verified", tone: "blue" }]);
          setSelectedBadgeId((current) => current || "alevi");
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  async function logVerificationEvent(payload: Record<string, unknown>) {
    if (!user) return;
    const token = await user.getIdToken().catch(() => "");
    await fetch("/api/verification-attempts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        uid: user.uid,
        displayName: profile?.displayName || user.email || "Meydan",
        ...payload,
      }),
    }).catch(() => null);
  }

  async function submitAnswer() {
    if (!current) return;
    const answer = currentAnswer;
    if (
      (current.kind !== "scale" && !answer) ||
      (Array.isArray(answer) && answer.length === 0)
    ) {
      return;
    }
    const durationMs = Date.now() - questionStartedAtRef.current;
    const correct = isAleviAnswerCorrect(current, answer);
    const interaction = {
      questionId: current.id,
      kind: current.kind,
      answer,
      correct,
      durationMs,
      at: new Date().toISOString(),
    };
    const nextInteractions = [...interactions, interaction];
    setInteractions(nextInteractions);
    await logVerificationEvent({
      event: "answer",
      questionId: current.id,
      skill: current.skill,
      kind: current.kind,
      answer,
      correct,
      durationMs,
    });

    if (!correct) {
      setError(t("test.quiz.notEnough"));
      return;
    }
    if (index < questions.length - 1) {
      const nextIndex = index + 1;
      setIndex(nextIndex);
      resetQuestionState(nextIndex);
      setError("");
      return;
    }

    setQuizCompleted(true);
    setError("");
  }

  async function submitBadgeApplication() {
    if (!selectedBadge) {
      setError(t("test.badge.noSelection"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      await logVerificationEvent({
        event: "complete",
        score: interactions.filter((item) => item.correct).length,
        total: questions.length,
        durationMs: interactions.reduce((sum, item) => sum + item.durationMs, 0),
        requestedBadge: selectedBadge.id,
        requestedBadgeName: selectedBadge.name,
        interactions,
      });
      await submitVerificationForReviewWithBadge({
        badgeId: selectedBadge.id,
        badgeName: selectedBadge.name,
      });
      await refreshProfile();
    } catch (caught) {
      setError(getAuthErrorMessage(caught, locale));
    } finally {
      setSaving(false);
    }
  }

  function renderQuestion(question: AleviQuestion) {
    if (question.kind === "order") {
      const list = orderValue.length ? orderValue : question.options;
      return (
        <div className="interactive-order-list">
          {list.map((option, itemIndex) => (
            <div className="interactive-order-item" key={option}>
              <GripVertical aria-hidden="true" />
              <span>{option}</span>
              <button
                type="button"
                onClick={() => setOrderValue(moveItem(list, itemIndex, -1))}
              >
                {t("test.quiz.up")}
              </button>
              <button
                type="button"
                onClick={() => setOrderValue(moveItem(list, itemIndex, 1))}
              >
                {t("test.quiz.down")}
              </button>
            </div>
          ))}
        </div>
      );
    }
    if (question.kind === "scale") {
      return (
        <div className="interactive-scale">
          <input
            type="range"
            min={1}
            max={5}
            value={scaleValue}
            onChange={(event) => setScaleValue(Number(event.target.value))}
          />
          <div>
            <span>{question.minLabel}</span>
            <strong>{scaleValue}/5</strong>
            <span>{question.maxLabel}</span>
          </div>
        </div>
      );
    }
    return (
      <div className="options">
        {question.options.map((option) => (
          <button
            className={selected === option ? "option active" : "option"}
            key={option}
            type="button"
            onClick={() => setSelected(option)}
          >
            {option}
          </button>
        ))}
      </div>
    );
  }

  return (
    <SocialLayout requireVerified={false}>
      <section className="test-page">
        <div className="approval-card">
          <BadgeCheck aria-hidden="true" />
          <div>
            <p className="eyebrow">{t("test.status.eyebrow")}</p>
            <h1>
              {isApproved
                ? t("test.status.approvedTitle")
                : profile?.verificationStatus === "pending"
                  ? t("test.status.pendingTitle")
                  : profile?.verificationStatus === "rejected"
                    ? t("test.status.rejectedTitle")
                    : t("test.status.defaultTitle")}
            </h1>
            <p className="copy">
              {isApproved
                ? t("test.status.approvedCopy")
                : profile?.verificationStatus === "pending"
                  ? t("test.status.pendingCopy")
                  : profile?.verificationStatus === "rejected"
                    ? t("test.status.rejectedCopy")
                    : t("test.status.defaultCopy")}
            </p>
            {profileError && <p className="error">{profileError}</p>}
          </div>
        </div>

        {isApproved && (
          <article className="quiz-card approved-card">
            <h2>{t("test.approved.title")}</h2>
            <p className="copy">{t("test.approved.copy")}</p>
          </article>
        )}

        {!isApproved && profile?.verificationStatus === "pending" && (
          <article className="quiz-card pending-card">
            <BadgeCheck aria-hidden="true" />
            <h2>{t("test.pending.title")}</h2>
            <p className="copy">{t("test.pending.copy")}</p>
            <div className="feed-actions-row">
              <button className="ghost" type="button" onClick={refreshProfile}>
                <RefreshCw aria-hidden="true" />
                {t("test.pending.refresh")}
              </button>
              <button className="ghost" type="button" onClick={logout}>
                <LogOut aria-hidden="true" />
                {t("test.pending.logout")}
              </button>
            </div>
          </article>
        )}

        {!isApproved && profile?.verificationStatus === "rejected" && (
          <article className="quiz-card rejected-card">
            <CircleX aria-hidden="true" />
            <h2>{t("test.rejected.title")}</h2>
            <p className="copy">{t("test.rejected.copy")}</p>
          </article>
        )}

        {!isApproved &&
          profile?.verificationStatus !== "pending" &&
          profile?.verificationStatus !== "rejected" &&
          quizCompleted && (
            <article className="quiz-card interactive-quiz-card">
              <div className="section-top">
                <div>
                  <p className="eyebrow">{t("test.badge.eyebrow")}</p>
                  <h2>{t("test.badge.title")}</h2>
                </div>
                <span className="quiz-kind">{t("test.badge.kind")}</span>
              </div>
              <p className="copy">{t("test.badge.copy")}</p>
              <div className="options badge-choice-grid">
                {badgeOptions.map((badge) => (
                  <button
                    className={
                      selectedBadgeId === badge.id
                        ? `option badge-label-chip active badge-${badge.tone}`
                        : `option badge-label-chip badge-${badge.tone}`
                    }
                    key={badge.id}
                    type="button"
                    onClick={() => setSelectedBadgeId(badge.id)}
                  >
                    <BadgeCheck aria-hidden="true" />
                    {badge.name}
                  </button>
                ))}
              </div>
              {error && <p className="error">{error}</p>}
              <button
                className="primary"
                type="button"
                disabled={saving || !selectedBadgeId}
                onClick={submitBadgeApplication}
              >
                {saving ? t("test.badge.sending") : t("test.badge.submit")}
                <ShieldCheck aria-hidden="true" />
              </button>
            </article>
          )}

        {!isApproved &&
          profile?.verificationStatus !== "pending" &&
          profile?.verificationStatus !== "rejected" &&
          !quizCompleted &&
          current && (
            <article className="quiz-card interactive-quiz-card">
              <div className="section-top">
                <div>
                  <p className="eyebrow">{current.skill}</p>
                  <h2>
                    {index + 1}/{questions.length}
                  </h2>
                </div>
                <span className="quiz-kind">{current.kind}</span>
              </div>
              <div className="quiz-progress" aria-hidden="true">
                <span style={{ width: `${progress}%` }} />
              </div>
              <h3>{current.question}</h3>
              {renderQuestion(current)}
              {error && <p className="error">{error}</p>}
              <button
                className="primary"
                type="button"
                disabled={saving}
                onClick={submitAnswer}
              >
                {saving ? t("test.quiz.sending") : t("test.quiz.save")}
                <ShieldCheck aria-hidden="true" />
              </button>
            </article>
          )}
      </section>
    </SocialLayout>
  );
}
