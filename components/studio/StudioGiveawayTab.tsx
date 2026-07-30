"use client";

import {
  AlertCircle,
  CheckCircle2,
  Gift,
  RotateCcw,
  Shuffle,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "../../context/I18nContext";
import { readApiError, toStudioUserMessage } from "../../lib/studio/studioErrors";

export type GiveawayEntry = {
  viewerName: string;
  joinedAt?: string;
};

export type Giveaway = {
  id: string;
  title?: string;
  keyword?: string;
  status?: "open" | "pending_confirmation" | "drawn" | "closed";
  entries?: GiveawayEntry[];
  entriesTotal?: number;
  entriesVisible?: number;
  entriesLimited?: boolean;
  winner?: GiveawayEntry | null;
  drawnAt?: string;
  confirmationExpiresAt?: string | null;
};

type Props = {
  creatorId: string;
  platformId: string;
  platformLabel: string;
  realtimeTick?: number;
  getAuthToken?: () => Promise<string>;
  chatMessages: Array<{
    viewerName?: string;
    message?: string;
    command?: string;
    createdAt?: string;
  }>;
  onStatus: (message: string) => void;
};

const GIVEAWAY_MATCH_SYNC_LIMIT = 5000;
const GIVEAWAY_ENTRY_RENDER_LIMIT = 200;

function formatGiveawayCount(value: number, locale: "tr" | "en" = "en") {
  return new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US").format(
    Math.max(0, value),
  );
}

function normalizeGiveawayText(value: string) {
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

function messageMatchesKeyword(message: string, command: string, keyword: string) {
  const key = normalizeGiveawayText(keyword.replace(/^!+/, "").trim());
  if (!key) return false;
  return normalizeGiveawayText(`${message} ${command ? `!${command}` : ""}`)
    .split(/\s+/)
    .map((token) => token.replace(/^!+/, "").replace(/[^\p{L}\p{N}_-]/gu, ""))
    .some((token) => token === key);
}

export default function StudioGiveawayTab({
  creatorId,
  platformId,
  platformLabel,
  realtimeTick = 0,
  getAuthToken,
  chatMessages,
  onStatus,
}: Props) {
  const { locale, t } = useI18n();
  const [giveaway, setGiveaway] = useState<Giveaway | null>(null);
  const [title, setTitle] = useState("Live stream giveaway");
  const [keyword, setKeyword] = useState("cekilis");
  const [loading, setLoading] = useState(false);
  const [missingWinner, setMissingWinner] = useState<GiveawayEntry | null>(null);
  const [excludedWinners, setExcludedWinners] = useState<string[]>([]);
  const [dismissedTimeoutKey, setDismissedTimeoutKey] = useState("");
  const [confirmCountdown, setConfirmCountdown] = useState(0);

  async function loadGiveaway() {
    if (!creatorId) return;
    const params = new URLSearchParams({
      creatorId,
      platform: platformId,
    });
    const token = await getAuthToken?.().catch(() => "");
    const response = await fetch(`/api/studio-giveaways?${params.toString()}`, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    const payload = (await response.json().catch(() => null)) as {
      giveaways?: Giveaway[];
      error?: string;
    } | null;
    if (!response.ok) {
      throw new Error(payload?.error ?? "Giveaway information could not be loaded.");
    }
    const active =
      (payload?.giveaways ?? []).find((item) => item.status === "open") ??
      payload?.giveaways?.[0];
    setGiveaway(active ?? null);
    if (active?.keyword) setKeyword(active.keyword);
    if (active?.title) setTitle(active.title);
  }

  useEffect(() => {
    void loadGiveaway().catch((caught) => {
      onStatus(toStudioUserMessage(caught, "Giveaway could not be loaded."));
    });
  }, [creatorId, platformId]);

  useEffect(() => {
    if (!creatorId) return;
    const timer = window.setInterval(() => {
      void loadGiveaway().catch(() => null);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [creatorId, platformId]);

  useEffect(() => {
    if (!creatorId || realtimeTick === 0) return;
    void loadGiveaway().catch(() => null);
  }, [creatorId, platformId, realtimeTick]);

  const chatMatches = useMemo(() => {
    return chatMessages
      .filter((item) =>
        messageMatchesKeyword(item.message ?? "", item.command ?? "", keyword),
      )
      .map((item) => item.viewerName)
      .filter(Boolean) as string[];
  }, [chatMessages, keyword]);
  const uniqueChatMatches = useMemo(
    () => Array.from(new Set(chatMatches)).slice(0, GIVEAWAY_MATCH_SYNC_LIMIT),
    [chatMatches],
  );

  async function runAction(body: Record<string, unknown>) {
    setLoading(true);
    onStatus("");
    try {
      const token = await getAuthToken?.().catch(() => "");
      const response = await fetch("/api/studio-giveaways", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        throw new Error(await readApiError(response, "Giveaway action failed."));
      }
      const payload = (await response.json()) as { giveaway?: Giveaway };
      setGiveaway(payload.giveaway ?? null);
      if (
        body.action === "draw" ||
        body.action === "confirm_winner" ||
        body.action === "reset"
      ) {
        setDismissedTimeoutKey("");
      }
      onStatus("Giveaway updated.");
    } catch (caught) {
      onStatus(toStudioUserMessage(caught, "Giveaway action could not be completed."));
    } finally {
      setLoading(false);
    }
  }

  function viewerKey(value?: string) {
    return (value ?? "").trim().toLocaleLowerCase("tr-TR");
  }

  async function drawWinner(extraExcluded = excludedWinners) {
    if (!giveaway?.id) return;
    setMissingWinner(null);
    setDismissedTimeoutKey(
      giveaway.winner?.viewerName && giveaway.drawnAt
        ? `${giveaway.winner.viewerName}:${giveaway.drawnAt}`
        : "",
    );
    await runAction({
      id: giveaway.id,
      action: "draw",
      excludedViewers: extraExcluded.map((viewerName) => ({ viewerName })),
    });
  }

  async function confirmWinner() {
    if (!giveaway?.id) return;
    await runAction({ id: giveaway.id, action: "confirm_winner" });
    setMissingWinner(null);
  }

  async function rerollMissingWinner() {
    const missing = missingWinner?.viewerName || giveaway?.winner?.viewerName;
    const nextExcluded = missing
      ? Array.from(new Set([...excludedWinners, missing]))
      : excludedWinners;
    setExcludedWinners(nextExcluded);
    setMissingWinner(null);
    await drawWinner(nextExcluded);
  }

  async function createGiveaway() {
    setLoading(true);
    onStatus("");
    try {
      const token = await getAuthToken?.().catch(() => "");
      const response = await fetch("/api/studio-giveaways", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          creatorId,
          platform: platformId,
          title,
          keyword,
          entries: uniqueChatMatches.map((viewerName) => ({
            viewerName,
          })),
        }),
      });
      if (!response.ok) {
        throw new Error(
          await readApiError(response, "New giveaway could not be created."),
        );
      }
      const payload = (await response.json()) as { giveaway?: Giveaway };
      setGiveaway(payload.giveaway ?? null);
      setExcludedWinners([]);
      setMissingWinner(null);
      setDismissedTimeoutKey("");
      onStatus("Giveaway started.");
    } catch (caught) {
      onStatus(toStudioUserMessage(caught, "Giveaway could not be created."));
    } finally {
      setLoading(false);
    }
  }

  const entries = giveaway?.entries ?? [];
  const entriesTotal = giveaway?.entriesTotal ?? entries.length;
  const visibleEntries = useMemo(
    () => entries.slice(0, GIVEAWAY_ENTRY_RENDER_LIMIT),
    [entries],
  );
  const hiddenEntries = Math.max(0, entriesTotal - visibleEntries.length);
  const winner = giveaway?.winner;
  const waitingForWinner =
    giveaway?.status === "pending_confirmation" && Boolean(winner);
  const winnerConfirmed = giveaway?.status === "drawn" && Boolean(winner);
  const hasExistingGiveaway =
    giveaway?.status === "open" ||
    giveaway?.status === "pending_confirmation" ||
    giveaway?.status === "drawn";
  const timeoutKey =
    winner && giveaway?.drawnAt ? `${winner.viewerName}:${giveaway.drawnAt}` : "";

  useEffect(() => {
    if (!waitingForWinner || !giveaway?.confirmationExpiresAt || !winner) {
      setConfirmCountdown(0);
      return;
    }
    const syncCountdown = () => {
      const remainingMs =
        new Date(giveaway.confirmationExpiresAt ?? "").getTime() - Date.now();
      setConfirmCountdown(Math.max(0, Math.ceil(remainingMs / 1000)));
      if (remainingMs <= 0 && timeoutKey !== dismissedTimeoutKey) {
        setMissingWinner((current) => current ?? winner);
      }
    };
    syncCountdown();
    const timer = window.setInterval(syncCountdown, 250);
    return () => window.clearInterval(timer);
  }, [
    waitingForWinner,
    giveaway?.confirmationExpiresAt,
    winner,
    timeoutKey,
    dismissedTimeoutKey,
  ]);

  useEffect(() => {
    if (!waitingForWinner || !winner || !giveaway?.drawnAt) return;
    const winnerKey = viewerKey(winner.viewerName);
    const drawnAt = new Date(giveaway.drawnAt).getTime();
    const hasWinnerMessage = chatMessages.some((item) => {
      if (viewerKey(item.viewerName) !== winnerKey) return false;
      const messageAt = item.createdAt
        ? new Date(item.createdAt).getTime()
        : Date.now();
      return (
        messageAt >= drawnAt && Boolean((item.message ?? item.command ?? "").trim())
      );
    });
    if (hasWinnerMessage) void confirmWinner();
  }, [waitingForWinner, winner?.viewerName, giveaway?.drawnAt, chatMessages]);

  return (
    <div className="studio-giveaway-layout">
      <div className="studio-giveaway-form">
        <div>
          <p className="eyebrow">{t("studio.giveaway.tool")}</p>
          <h2>{t("studio.giveaway.quick")}</h2>
          <p className="copy">
            {t("studio.giveaway.copy", {
              keyword: `!${keyword || "cekilis"}`,
              platform: platformLabel,
            })}
          </p>
        </div>
        <label>
          {t("studio.giveaway.name")}
          <input
            className="studio-field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label>
          {t("studio.giveaway.keyword")}
          <input
            className="studio-field"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value.replace(/^!+/, ""))}
            placeholder="cekilis"
          />
        </label>
        <div className="studio-giveaway-actions">
          <button
            className="post-button"
            type="button"
            disabled={loading || hasExistingGiveaway}
            title={
              hasExistingGiveaway
                ? t("studio.giveaway.activeTitle")
                : t("studio.giveaway.startTitle")
            }
            onClick={() => void createGiveaway()}
          >
            <Gift aria-hidden="true" />
            {t("studio.giveaway.start")}
          </button>
          {giveaway?.id && (
            <>
              <span className="studio-giveaway-live-pill">
                {t("studio.giveaway.autoMatches", {
                  count: formatGiveawayCount(uniqueChatMatches.length, locale),
                })}
              </span>
              <button
                className="outline-pill"
                type="button"
                disabled={loading || entriesTotal === 0}
                onClick={() => void drawWinner()}
              >
                <Shuffle aria-hidden="true" />
                {t("studio.giveaway.draw")}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="studio-giveaway-side">
        <div className="studio-giveaway-stat">
          <Users aria-hidden="true" />
          <div>
            <span>{t("studio.giveaway.participant")}</span>
            <strong>{formatGiveawayCount(entriesTotal, locale)}</strong>
          </div>
        </div>

        {winner && (
          <article
            className={
              waitingForWinner
                ? "studio-giveaway-winner pending"
                : "studio-giveaway-winner"
            }
          >
            <p className="eyebrow">
              {waitingForWinner
                ? t("studio.giveaway.waitingConfirmation")
                : t("studio.giveaway.winner")}
            </p>
            <h2>{winner.viewerName}</h2>
            {waitingForWinner ? (
              <small>
                {t("studio.giveaway.claimHelp", { seconds: confirmCountdown })}
              </small>
            ) : giveaway?.drawnAt ? (
              <small>
                {new Date(giveaway.drawnAt).toLocaleString(
                  locale === "tr" ? "tr-TR" : "en-US",
                )}
              </small>
            ) : null}
            {winnerConfirmed && (
              <span className="studio-giveaway-confirmed">
                <CheckCircle2 aria-hidden="true" />
                {t("studio.giveaway.confirmed")}
              </span>
            )}
          </article>
        )}

        <div className="studio-giveaway-entries custom-scrollbar">
          {visibleEntries.map((entry) => (
            <article key={`${entry.viewerName}-${entry.joinedAt}`}>
              <strong>{entry.viewerName}</strong>
              {entry.joinedAt && (
                <small>
                  {new Date(entry.joinedAt).toLocaleString(
                    locale === "tr" ? "tr-TR" : "en-US",
                  )}
                </small>
              )}
            </article>
          ))}
          {hiddenEntries > 0 && (
            <p className="studio-list-cap-note">
              {t("studio.giveaway.capNote", {
                shown: formatGiveawayCount(visibleEntries.length, locale),
                total: formatGiveawayCount(entriesTotal, locale),
              })}
            </p>
          )}
          {entriesTotal === 0 && (
            <p className="wallet-empty">{t("studio.giveaway.empty")}</p>
          )}
        </div>
      </div>
      {missingWinner && (
        <div className="report-modal-backdrop" role="presentation">
          <div className="report-modal studio-giveaway-timeout">
            <div className="report-modal-head">
              <div>
                <span className="eyebrow">{t("studio.giveaway.missingWinner")}</span>
                <h2>
                  {t("studio.giveaway.claimLost", {
                    name: missingWinner.viewerName,
                  })}
                </h2>
              </div>
              <AlertCircle aria-hidden="true" />
            </div>
            <p>{t("studio.giveaway.rerollCopy")}</p>
            <div className="report-modal-actions">
              <button
                className="outline-pill"
                type="button"
                disabled={loading}
                onClick={() => {
                  setDismissedTimeoutKey(timeoutKey);
                  setMissingWinner(null);
                }}
              >
                {t("studio.giveaway.wait")}
              </button>
              <button
                className="post-button"
                type="button"
                disabled={loading}
                onClick={() => void rerollMissingWinner()}
              >
                <RotateCcw aria-hidden="true" />
                {t("studio.giveaway.drawAgain")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
