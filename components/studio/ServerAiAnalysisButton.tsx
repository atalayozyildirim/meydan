"use client";

import { useState } from "react";
import { useI18n } from "../../context/I18nContext";

type ServerAiAnalysisButtonProps = {
  creatorId?: string;
  platformId?: string;
  user?: { getIdToken?: () => Promise<string> } | null;
};

export function ServerAiAnalysisButton({
  creatorId,
  platformId,
  user,
}: ServerAiAnalysisButtonProps) {
  const { t } = useI18n();
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  return (
    <>
      <button
        className="outline-pill"
        type="button"
        disabled={loading}
        onClick={() =>
          void generateAnalysis({
            creatorId,
            platformId,
            user,
            setSummary,
            setError,
            setLoading,
            fallbackError: t("studio.ai.error"),
          })
        }
      >
        {loading ? t("studio.ai.button.loading") : t("studio.ai.button.create")}
      </button>
      {error && <p className="feed-warning studio-ai-error">{error}</p>}
      {summary && (
        <section className="studio-ai-overview-card">
          <div>
            <span>{t("studio.ai.coach")}</span>
            <h3>{t("studio.ai.summary")}</h3>
            <p>{summary}</p>
          </div>
        </section>
      )}
    </>
  );
}

async function generateAnalysis(input: {
  creatorId?: string;
  platformId?: string;
  user?: { getIdToken?: () => Promise<string> } | null;
  setSummary: (value: string) => void;
  setError: (value: string) => void;
  setLoading: (value: boolean) => void;
  fallbackError: string;
}) {
  input.setLoading(true);
  input.setError("");
  try {
    const payload = await requestAnalysis(input);
    input.setSummary(payload?.aiAnalysis?.summary || "");
  } catch (error) {
    input.setError(error instanceof Error ? error.message : input.fallbackError);
  } finally {
    input.setLoading(false);
  }
}

async function requestAnalysis(input: {
  creatorId?: string;
  platformId?: string;
  user?: { getIdToken?: () => Promise<string> } | null;
  fallbackError: string;
}) {
  const token = await input.user?.getIdToken?.();
  const response = await fetch("/api/ai/creator-analysis", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      creatorId: input.creatorId,
      platform: input.platformId || "kick",
    }),
  });
  const payload = (await response.json().catch(() => null)) as {
    aiAnalysis?: { summary?: string };
    error?: string;
  } | null;
  if (!response.ok) throw new Error(payload?.error || input.fallbackError);
  return payload;
}
