"use client";

import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  ShieldCheck,
  Twitch,
  X,
} from "lucide-react";
import type { MouseEvent } from "react";
import { useI18n } from "../../context/I18nContext";

interface ModelPopupProps {
  SeePopupModal: boolean;
  setIsPopupModal: (state: boolean) => void;
  loadingKey: string;
  creatorNote: string;
  setCreatorNote: (val: string) => void;
  influencerReady: boolean;
  identityStatus: "pending" | "rejected" | "none";
  phoneNumber: string;
  setPhoneNumber: (val: string) => void;
  primaryPlatform: string;
  setPrimaryPlatform: (val: string) => void;
  kickUsername: string;
  setKickUsername: (val: string) => void;
  twitchUsername: string;
  setTwitchUsername: (val: string) => void;
  youtubeUrl: string;
  setYoutubeUrl: (val: string) => void;
  requestInfluencerVerification: () => Promise<void>;
  currentUserId?: string;
  getAuthToken?: () => Promise<string>;
  connectionMessage?: string;
  phoneOtpEnabled?: boolean;
  phoneOtpCode?: string;
  setPhoneOtpCode?: (val: string) => void;
  phoneOtpSent?: boolean;
  phoneOtpVerified?: boolean;
  phoneOtpMessage?: string;
  sendPhoneOtp?: () => Promise<void>;
  verifyPhoneOtp?: () => Promise<void>;
}

const CREATOR_DRAFT_KEY = "meydan:creator-application-draft";

function formatPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 12);
  const local = digits.startsWith("90") ? digits.slice(2, 12) : digits.slice(0, 10);
  const first = local.slice(0, 3);
  const second = local.slice(3, 6);
  const third = local.slice(6, 8);
  const fourth = local.slice(8, 10);

  if (!local) return "";
  let formatted = `+90 (${first}`;
  if (first.length === 3) formatted += ")";
  if (second) formatted += ` ${second}`;
  if (third) formatted += ` ${third}`;
  if (fourth) formatted += ` ${fourth}`;
  return formatted;
}

export const CreatorModal = (props: ModelPopupProps) => {
  const { t } = useI18n();

  if (!props.SeePopupModal) return null;

  const statusLabel = props.influencerReady
    ? t("creatorModal.status.active")
    : props.identityStatus === "pending"
      ? t("creatorModal.status.pending")
      : props.identityStatus === "rejected"
        ? t("creatorModal.status.rejected")
        : t("creatorModal.status.new");
  const title = props.influencerReady
    ? t("creatorModal.title.active")
    : props.identityStatus === "pending"
      ? t("creatorModal.title.pending")
      : props.identityStatus === "rejected"
        ? t("creatorModal.title.rejected")
        : t("creatorModal.title.new");
  const kickReady = Boolean(props.kickUsername);
  const twitchReady = Boolean(props.twitchUsername);
  const connectionIsSuccess = props.connectionMessage?.includes("kuruldu");
  const canSubmit =
    props.loadingKey !== "identity" &&
    (!props.phoneOtpEnabled || props.phoneOtpVerified) &&
    (props.primaryPlatform !== "kick" || kickReady) &&
    (props.primaryPlatform !== "twitch" || twitchReady);

  const saveDraft = (provider?: "kick" | "twitch") => {
    window.localStorage.setItem(
      CREATOR_DRAFT_KEY,
      JSON.stringify({
        phoneNumber: props.phoneNumber,
        primaryPlatform: provider ?? props.primaryPlatform,
        kickUsername: props.kickUsername,
        twitchUsername: props.twitchUsername,
        youtubeUrl: props.youtubeUrl,
        creatorNote: props.creatorNote,
      }),
    );
  };

  const connectProvider = async (
    event: MouseEvent<HTMLAnchorElement>,
    provider: "kick" | "twitch",
  ) => {
    event.preventDefault();
    props.setPrimaryPlatform(provider);
    saveDraft(provider);
    if (!props.currentUserId) return;
    const token = await props.getAuthToken?.().catch(() => "");
    if (!token) return;
    window.location.href = `/api/platform-connections/${provider}/start?uid=${encodeURIComponent(
      props.currentUserId,
    )}&token=${encodeURIComponent(token)}`;
  };

  return (
    <div
      className="report-modal-backdrop"
      onClick={() => {
        if (!props.loadingKey) props.setIsPopupModal(false);
      }}
    >
      <section
        className="report-modal creator-approval-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="creator-approval-shell">
          <button
            className="creator-approval-close"
            type="button"
            aria-label={t("creatorModal.close")}
            disabled={Boolean(props.loadingKey)}
            onClick={() => props.setIsPopupModal(false)}
          >
            <X aria-hidden="true" />
          </button>

          <aside className="creator-approval-summary">
            <span className="creator-approval-icon" aria-hidden="true">
              <ShieldCheck />
            </span>
            <div>
              <p className="eyebrow">{t("creatorModal.eyebrow")}</p>
              <h2>{title}</h2>
              <p className="copy">{t("creatorModal.copy")}</p>
            </div>
            <div className="creator-approval-status-row" aria-label={statusLabel}>
              <span className="active">{statusLabel}</span>
              <span>{t("creatorModal.step.phone")}</span>
              <span>{t("creatorModal.step.platform")}</span>
              <span>{t("creatorModal.step.review")}</span>
            </div>
          </aside>

          {!props.influencerReady && props.identityStatus !== "pending" && (
            <form
              className="creator-approval-form"
              onSubmit={(event) => {
                event.preventDefault();
                void props.requestInfluencerVerification();
              }}
            >
              {props.connectionMessage && (
                <div
                  className={`provider-modal-message${
                    connectionIsSuccess ? " success" : ""
                  }`}
                  role="status"
                >
                  {connectionIsSuccess ? (
                    <CheckCircle2 aria-hidden="true" />
                  ) : (
                    <AlertCircle aria-hidden="true" />
                  )}
                  <span>{props.connectionMessage}</span>
                </div>
              )}

              <div className="creator-form-grid">
                <label className="creator-field">
                  <span>{t("creatorModal.step.phone")}</span>
                  <input
                    value={props.phoneNumber}
                    onChange={(event) =>
                      props.setPhoneNumber(formatPhoneNumber(event.target.value))
                    }
                    placeholder="+90 (5xx) xxx xx xx"
                    autoComplete="tel"
                    inputMode="tel"
                  />
                </label>

                <label className="creator-field creator-field-wide">
                  <span>{t("creatorModal.notePlaceholder")}</span>
                  <input
                    value={props.creatorNote}
                    onChange={(event) => props.setCreatorNote(event.target.value)}
                    placeholder={t("creatorModal.notePlaceholder")}
                  />
                </label>
              </div>

              {props.phoneOtpEnabled && (
                <div className="creator-phone-otp">
                  <div id="creator-phone-recaptcha" />
                  <div className="creator-phone-otp-head">
                    <strong>
                      {props.phoneOtpVerified
                        ? t("creatorModal.phoneVerified")
                        : t("creatorModal.phoneOtp")}
                    </strong>
                    <button
                      className="outline-pill"
                      type="button"
                      disabled={
                        props.loadingKey === "phone-otp" || props.phoneOtpVerified
                      }
                      onClick={() => void props.sendPhoneOtp?.()}
                    >
                      {props.phoneOtpSent
                        ? t("creatorModal.resendCode")
                        : t("creatorModal.sendCode")}
                    </button>
                  </div>
                  {props.phoneOtpSent && !props.phoneOtpVerified && (
                    <div className="creator-phone-otp-row">
                      <input
                        value={props.phoneOtpCode ?? ""}
                        onChange={(event) =>
                          props.setPhoneOtpCode?.(
                            event.target.value.replace(/\D/g, "").slice(0, 8),
                          )
                        }
                        placeholder={t("creatorModal.smsPlaceholder")}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                      />
                      <button
                        className="post-button"
                        type="button"
                        disabled={props.loadingKey === "phone-verify"}
                        onClick={() => void props.verifyPhoneOtp?.()}
                      >
                        {t("creatorModal.verify")}
                      </button>
                    </div>
                  )}
                  {props.phoneOtpMessage && (
                    <p className={props.phoneOtpVerified ? "success" : ""}>
                      {props.phoneOtpMessage}
                    </p>
                  )}
                </div>
              )}

              <label className="creator-field">
                <span>{t("creatorModal.primaryPlatform")}</span>
                <select
                  value={props.primaryPlatform}
                  onChange={(event) => props.setPrimaryPlatform(event.target.value)}
                >
                  <option value="kick">Kick</option>
                  <option value="twitch">Twitch</option>
                </select>
              </label>

              <div className="provider-connect-grid">
                <a
                  className={`provider-connect-button${kickReady ? " connected" : ""}`}
                  href={
                    props.currentUserId
                      ? `/api/platform-connections/kick/start?uid=${encodeURIComponent(props.currentUserId)}`
                      : "#"
                  }
                  onClick={(event) => void connectProvider(event, "kick")}
                  aria-disabled={!props.currentUserId}
                >
                  <span className="provider-brand-mark kick" aria-hidden="true">
                    <svg viewBox="0 0 1539.02 1539.02" aria-hidden="true">
                      <path
                        d="M0 0h1539.02v1539.02H0z"
                        fill="currentColor"
                        opacity="0.16"
                      />
                      <path
                        d="M278.26 216.86H646.7v245.62h122.81V339.67h122.81V216.86h368.43v368.43h-122.81V708.1h-122.81v122.81h122.81v122.81h122.81v368.44H892.32v-122.81H769.51v-122.81H646.7v245.62H278.26z"
                        fill="currentColor"
                      />
                    </svg>
                  </span>
                  <span>
                    <strong>
                      {kickReady
                        ? t("creatorModal.kickConnected")
                        : t("creatorModal.kickConnect")}
                    </strong>
                    <small>
                      {kickReady
                        ? `@${props.kickUsername}`
                        : t("creatorModal.kickCopy")}
                    </small>
                  </span>
                </a>
                <a
                  className={`provider-connect-button twitch${twitchReady ? " connected" : ""}`}
                  href={
                    props.currentUserId
                      ? `/api/platform-connections/twitch/start?uid=${encodeURIComponent(props.currentUserId)}`
                      : "#"
                  }
                  onClick={(event) => void connectProvider(event, "twitch")}
                  aria-disabled={!props.currentUserId}
                >
                  <span className="provider-brand-mark twitch" aria-hidden="true">
                    <Twitch />
                  </span>
                  <span>
                    <strong>
                      {twitchReady
                        ? t("creatorModal.twitchConnected")
                        : t("creatorModal.twitchConnect")}
                    </strong>
                    <small>
                      {twitchReady
                        ? `@${props.twitchUsername}`
                        : t("creatorModal.twitchCopy")}
                    </small>
                  </span>
                </a>
              </div>

              <div className="provider-submit-state">
                <span
                  className={
                    props.primaryPlatform === "kick" && kickReady ? "ready" : ""
                  }
                >
                  Kick{" "}
                  {kickReady ? t("creatorModal.ready") : t("creatorModal.notConnected")}
                </span>
                <span
                  className={
                    props.primaryPlatform === "twitch" && twitchReady ? "ready" : ""
                  }
                >
                  Twitch{" "}
                  {twitchReady
                    ? t("creatorModal.ready")
                    : t("creatorModal.notConnected")}
                </span>
              </div>

              <button
                className="post-button creator-approval-submit"
                type="submit"
                disabled={!canSubmit}
              >
                {props.loadingKey === "identity" ? (
                  <span className="fire-lottie" aria-hidden="true">
                    <span className="fire-lottie-glow" />
                    <span className="fire-lottie-flame fire-lottie-flame-back" />
                    <span className="fire-lottie-flame fire-lottie-flame-front" />
                    <span className="fire-lottie-core" />
                  </span>
                ) : (
                  <BadgeCheck aria-hidden="true" />
                )}
                {props.loadingKey === "identity"
                  ? t("creatorModal.submitting")
                  : props.primaryPlatform === "kick" && !kickReady
                    ? t("creatorModal.requireKick")
                    : props.primaryPlatform === "twitch" && !twitchReady
                      ? t("creatorModal.requireTwitch")
                      : props.phoneOtpEnabled && !props.phoneOtpVerified
                        ? t("creatorModal.requirePhone")
                        : t("creatorModal.submit")}
              </button>
            </form>
          )}

          {props.influencerReady && (
            <div className="creator-approved-state">
              <BadgeCheck aria-hidden="true" />
              <strong>{t("creatorModal.title.active")}</strong>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
