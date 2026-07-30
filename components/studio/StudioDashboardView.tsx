"use client";

import {
  AlertCircle,
  BadgeCheck,
  BarChart3,
  Eye,
  Film,
  RadioTower,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";

import { useI18n } from "../../context/I18nContext";
import StudioLayout from "../layout/StudioLayout";

import type {
  LiveLinkItem,
  StudioModerator,
  StudioOverviewTab,
  StudioQuizSnapshot,
  StudioTab,
} from "../../util/studio/dashboardTypes";
import { formatCount } from "../../util/studio/dashboardUtils";
import FeedbackModal from "../modal/FeedbackModal";
import { StudioCommunityModalView } from "../modal/StudioCommunityModalView";
import { StudioSettingsModalView } from "../modal/StudioSettingsModalView";
import { StudioLinksPanelView } from "./StudioLinksPanelView";
import { StudioOverviewPanelView } from "./StudioOverviewPanelView";
import { StudioQuizPanelView } from "./StudioQuizPanelView";

type StudioDashboardViewModel = Record<string, any> & {
  OVERVIEW_TABS: Array<{
    id: StudioOverviewTab;
    label: string;
    icon: typeof BarChart3;
  }>;
  channelEmotes: Array<Record<string, any>>;
  channelDetails: Array<Record<string, any>>;
  channelFollowersList: Array<Record<string, any>>;
  kickRewards: Array<Record<string, any>>;
  kickRewardRedemptions: Array<Record<string, any>>;
  topClips: Array<Record<string, any>>;
  channelStats: Array<{
    id: string;
    label: string;
    value: string;
    icon: typeof BarChart3;
    ready: boolean;
  }>;
  moderatedCreators: Array<Record<string, any>>;
  moderators: StudioModerator[];
  quiz: StudioQuizSnapshot | null;
  quizOptions: string[];
  studioPlatforms: Array<{ id: string; label: string; handle?: string }>;
  visibleKickChat: {
    items: Array<Record<string, any>>;
    total: number;
    hidden: number;
  };
  visibleLinks: {
    items: LiveLinkItem[];
    total: number;
    hidden: number;
  };
  visibleLiveChatters: {
    items: Array<Record<string, any>>;
    total: number;
    hidden: number;
  };
  visibleRecentChatters: {
    items: Array<Record<string, any>>;
    total: number;
    hidden: number;
  };
  visibleTabs: Array<{ id: StudioTab; label: string; icon: typeof BarChart3 }>;
};

export function StudioDashboardView({ model }: { model: StudioDashboardViewModel }) {
  const { t } = useI18n();
  const {
    canEnterStudio,
    canManageStudioModerators,
    canUseCreatorTools,
    canUseFullStudio,
    channelAvatar,
    channelDetails,
    channelDisplayName,
    channelEmotes,
    channelFollowersList,
    kickRewards,
    kickRewardRedemptions,
    channelFollowers,
    channelHandleLabel,
    channelMissing,
    channelStats,
    channelTitle,
    chatRuntime,
    connection,
    counts,
    feedbackModal,
    identityStatus,
    isLoading,
    kickChatDetail,
    kickChatHealthy,
    kickChatStatus,
    moderatedCreators,
    platform,
    platformIntegration,
    refreshAll,
    setCommunityError,
    setCommunityModalOpen,
    setCreatorId,
    setFeedbackModal,
    setSelectedPlatform,
    setSettingsOpen,
    setTab,
    shouldShowChannelHandle,
    socketStatus,
    startProviderConnection,
    status,
    studioPlatforms,
    tab,
    targetCreatorId,
    topClips,
    visibleTabs,
  } = model;
  const showChannelSections = Boolean(
    channelDetails.length ||
      channelFollowersList.length ||
      channelEmotes.length ||
      kickRewards.length ||
      kickRewardRedemptions.length ||
      topClips.length,
  );
  return (
    <StudioLayout>
      <div className="studio-page">
        <div className="feed-title creator-studio-title studio-page-head">
          <div className="studio-page-head-main">
            <p className="eyebrow">{t("studio.title")}</p>
            {canEnterStudio ? (
              <>
                <h1>{channelTitle || t("studio.streamerCenter")}</h1>
                <div className="studio-channel-meta">
                  <span className="studio-channel-avatar" aria-hidden="true">
                    <span
                      className="studio-platform-mark studio-platform-mark-sm"
                      style={{
                        borderColor: platform.accent,
                        color: platform.accent,
                        background: platform.accentSoft,
                      }}
                    >
                      {platform.id === "twitch" ? (
                        <svg
                          xmlns="http://w3.org"
                          viewBox="0 0 24 24"
                          width="100%"
                          height="100%"
                        >
                          <path
                            fill="#9147ff"
                            d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"
                          />
                        </svg>
                      ) : platform.id === "youtube" ? (
                        "Youtube"
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 1539.02 1539.02"
                        >
                          <path d="M0 0h1539.02v1539.02H0z" />
                          <path
                            d="M278.26 216.86H646.7v245.62h122.81V339.67h122.81V216.86h368.43v368.43h-122.81V708.1h-122.81v122.81h122.81v122.81h122.81v368.44H892.32v-122.81H769.51v-122.81H646.7v245.62H278.26z"
                            style={{ fill: "#53fc19", fillRule: "evenodd" }}
                          />
                        </svg>
                      )}
                    </span>
                    {channelAvatar ? (
                      <img
                        src={channelAvatar}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={(event) => {
                          event.currentTarget.hidden = true;
                        }}
                      />
                    ) : null}
                  </span>
                  <div className="studio-channel-meta-text">
                    <strong>
                      {channelDisplayName}
                      {shouldShowChannelHandle ? ` · ${channelHandleLabel}` : ""}
                    </strong>
                    <div className="studio-channel-status-row">
                      {canUseFullStudio ? (
                        <>
                          {typeof channelFollowers === "number" && (
                            <span className="studio-connection-pill status-connected">
                              {formatCount(channelFollowers)} {t("studio.followers")}
                            </span>
                          )}
                          <span
                            className={`studio-connection-pill status-${connection.code}`}
                            style={
                              connection.code === "connected"
                                ? {
                                    borderColor: platform.accent,
                                    color: platform.accent,
                                  }
                                : undefined
                            }
                          >
                            {connection.label}
                            {platformIntegration?.live?.isLive
                              ? ` · ${platformIntegration.live.viewerCount} ${t("studio.viewers")}`
                              : ""}
                          </span>
                          <span
                            className={`studio-connection-pill status-${socketStatus === "connected" ? "connected" : "pending"}`}
                          >
                            WS{" "}
                            {socketStatus === "connected"
                              ? t("studio.socket.connected")
                              : socketStatus === "reconnecting"
                                ? t("studio.socket.reconnecting")
                                : t("studio.socket.connecting")}
                          </span>
                          {platform.id === "kick" && (
                            <span
                              className={`studio-connection-pill status-${
                                kickChatHealthy ? "connected" : "pending"
                              }`}
                              title={chatRuntime?.lastError || undefined}
                            >
                              Kick chat {kickChatStatus}
                              {kickChatDetail ? ` · ${kickChatDetail}` : ""}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="studio-connection-pill status-connected">
                            {t("studio.quizModerator")}
                          </span>
                          <span className="studio-connection-pill status-pending">
                            {t("studio.quizActionsOnly")}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {canUseFullStudio && (
                  <section
                    className="studio-channel-info-panel"
                    aria-label={t("studio.channelInfo")}
                  >
                    <div className="studio-channel-stat-grid">
                      {channelStats.map((item) => {
                        const Icon = item.icon;
                        return (
                          <article
                            className={`studio-channel-stat${item.ready ? " ready" : ""}`}
                            key={item.id}
                          >
                            <Icon aria-hidden="true" />
                            <span>{item.label}</span>
                            <strong>{item.value}</strong>
                          </article>
                        );
                      })}
                    </div>
                    {showChannelSections && (
                      <>
                        {channelDetails.length > 0 && (
                          <div className="studio-channel-emote-row studio-channel-details-row">
                          <div>
                            <span>{t("studio.channelSnapshot")}</span>
                            <strong>
                              {channelDetails.length
                                ? t("studio.channelFieldCount", {
                                    count: channelDetails.length,
                                  })
                                : t("studio.noChannelData")}
                            </strong>
                          </div>
                          {channelDetails.length > 0 ? (
                            <div className="studio-channel-detail-grid custom-scrollbar">
                              {channelDetails.map((detail) => (
                                <article key={detail.id}>
                                  {detail.imageUrl ? (
                                    <img
                                      src={detail.imageUrl}
                                      alt=""
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                      onError={(event) => {
                                        event.currentTarget.hidden = true;
                                      }}
                                    />
                                  ) : null}
                                  <span>{detail.label}</span>
                                  <strong title={detail.value}>{detail.value}</strong>
                                </article>
                              ))}
                            </div>
                          ) : (
                            <p>{t("studio.noChannelDataCopy")}</p>
                          )}
                          </div>
                        )}
                        {channelFollowersList.length > 0 && (
                          <div className="studio-channel-emote-row studio-channel-followers-row">
                          <div>
                            <span>{t("studio.recentFollowers")}</span>
                            <strong>
                              {channelFollowersList.length
                                ? t("studio.followerListCount", {
                                    count: channelFollowersList.length,
                                  })
                                : t("studio.noFollowerList")}
                            </strong>
                          </div>
                          {channelFollowersList.length > 0 ? (
                            <div className="studio-channel-followers">
                              {channelFollowersList.map((follower) => (
                                <article key={follower.id || follower.username}>
                                  {follower.profileImageUrl ? (
                                    <img
                                      src={follower.profileImageUrl}
                                      alt=""
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                      onError={(event) => {
                                        event.currentTarget.hidden = true;
                                      }}
                                    />
                                  ) : (
                                    <span aria-hidden="true">
                                      {(follower.displayName || follower.username || "?")
                                        .slice(0, 1)
                                        .toUpperCase()}
                                    </span>
                                  )}
                                  <div>
                                    <strong>
                                      {follower.displayName || follower.username}
                                    </strong>
                                    <small>
                                      @{follower.username}
                                      {follower.followedAt &&
                                      !Number.isNaN(
                                        new Date(follower.followedAt).getTime(),
                                      )
                                        ? ` · ${new Date(
                                            follower.followedAt,
                                          ).toLocaleDateString()}`
                                        : ""}
                                    </small>
                                  </div>
                                </article>
                              ))}
                            </div>
                          ) : (
                            <p>{t("studio.noFollowerListCopy")}</p>
                          )}
                          </div>
                        )}
                        {channelEmotes.length > 0 && (
                          <div className="studio-channel-emote-row">
                          <div>
                            <span>{t("studio.emotes")}</span>
                            <strong>
                              {channelEmotes.length
                                ? t("studio.emoteCount", { count: channelEmotes.length })
                                : t("studio.noEmoteData")}
                            </strong>
                          </div>
                          {channelEmotes.length > 0 ? (
                            <div
                              className="studio-channel-emotes"
                              aria-label={t("studio.emotes")}
                            >
                              {channelEmotes.map((emote) => (
                                <img
                                  src={emote.imageUrl}
                                  alt={emote.name}
                                  title={emote.name}
                                  key={emote.id}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                />
                              ))}
                            </div>
                          ) : (
                            <p>{t("studio.noEmoteCopy")}</p>
                          )}
                          </div>
                        )}
                        {kickRewards.length > 0 && (
                          <div className="studio-channel-emote-row studio-kick-rewards-row">
                          <div>
                            <span>{t("studio.rewards")}</span>
                            <strong>
                              {kickRewards.length
                                ? t("studio.rewardCount", { count: kickRewards.length })
                                : t("studio.noRewardData")}
                            </strong>
                          </div>
                          {kickRewards.length > 0 ? (
                            <div className="studio-kick-rewards">
                              {kickRewards.map((reward) => (
                                <article key={reward.id}>
                                  <span
                                    style={{
                                      backgroundColor:
                                        reward.backgroundColor || platform.accent,
                                    }}
                                    aria-hidden="true"
                                  />
                                  <div>
                                    <strong>{reward.title}</strong>
                                    <small>
                                      {formatCount(Number(reward.cost ?? 0))} puan
                                      {reward.enabled === false ? " · disabled" : ""}
                                      {reward.paused ? " · paused" : ""}
                                    </small>
                                  </div>
                                </article>
                              ))}
                            </div>
                          ) : (
                            <p>{t("studio.rewardCopy")}</p>
                          )}
                          </div>
                        )}
                        {kickRewardRedemptions.length > 0 && (
                          <div className="studio-channel-emote-row studio-kick-rewards-row">
                          <div>
                            <span>{t("studio.rewardRequests")}</span>
                            <strong>
                              {kickRewardRedemptions.length
                                ? t("studio.requestCount", {
                                    count: kickRewardRedemptions.length,
                                  })
                                : t("studio.noRequests")}
                            </strong>
                          </div>
                          {kickRewardRedemptions.length > 0 ? (
                            <div className="studio-kick-rewards">
                              {kickRewardRedemptions.slice(0, 6).map((item) => (
                                <article key={item.id}>
                                  <span style={{ backgroundColor: platform.accent }} />
                                  <div>
                                    <strong>
                                      {item.rewardTitle ||
                                        item.rewardId ||
                                        t("studio.reward")}
                                    </strong>
                                    <small>
                                      {item.username || t("studio.viewer")}
                                      {item.status ? ` · ${item.status}` : ""}
                                    </small>
                                  </div>
                                </article>
                              ))}
                            </div>
                          ) : (
                            <p>{t("studio.noRequestCopy")}</p>
                          )}
                          </div>
                        )}
                        {topClips.length > 0 && (
                          <div className="studio-channel-emote-row studio-top-clips-row">
                          <div>
                            <span>{t("studio.topClips")}</span>
                            <strong>
                              {topClips.length
                                ? t("studio.recordCount", { count: topClips.length })
                                : t("studio.noClipData")}
                            </strong>
                          </div>
                          {topClips.length > 0 ? (
                            <div className="studio-top-clips">
                              {topClips.map((clip) => (
                                <article key={clip.id}>
                                  {clip.thumbnailUrl || clip.categoryImageUrl ? (
                                    <img
                                      src={clip.thumbnailUrl || clip.categoryImageUrl}
                                      alt=""
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <span className="studio-clip-icon">
                                      <Film aria-hidden="true" />
                                    </span>
                                  )}
                                  <div>
                                    <strong>
                                      {clip.title ||
                                        clip.categoryName ||
                                        t("studio.streamRecording")}
                                    </strong>
                                    <small>
                                      <Eye aria-hidden="true" />
                                      {formatCount(
                                        Math.max(
                                          Number(clip.views ?? 0),
                                          Number(clip.viewerCount ?? 0),
                                        ),
                                      )}
                                    </small>
                                  </div>
                                </article>
                              ))}
                            </div>
                          ) : (
                            <p>{t("studio.noClipCopy")}</p>
                          )}
                          </div>
                        )}
                      </>
                    )}
                  </section>
                )}
                {canUseFullStudio && studioPlatforms.length > 0 && (
                  <div
                    className="studio-platform-switcher"
                    aria-label={t("studio.channelSelection")}
                  >
                    <RadioTower aria-hidden="true" />
                    {studioPlatforms.map((item) => {
                      const active = platform.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={active ? "active" : ""}
                          onClick={() => {
                            if (item.handle) setSelectedPlatform(item.id);
                            else void startProviderConnection(item.id);
                          }}
                          style={
                            active
                              ? {
                                  borderColor: platform.accent,
                                  color: platform.accent,
                                }
                              : undefined
                          }
                        >
                          {item.label}
                          <span>
                            {item.handle
                              ? `@${item.handle.replace(/^@+/, "")}`
                              : t("studio.connect")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {!canUseFullStudio && moderatedCreators.length > 1 && (
                  <div
                    className="studio-platform-switcher studio-moderator-switcher"
                    aria-label={t("studio.moderatorSelection")}
                  >
                    <ShieldCheck aria-hidden="true" />
                    {moderatedCreators.map((item) => {
                      const active = item.creatorId === targetCreatorId;
                      return (
                        <button
                          key={item.creatorId}
                          type="button"
                          className={active ? "active" : ""}
                          onClick={() => {
                            setCreatorId(item.creatorId);
                            setSelectedPlatform("");
                          }}
                          style={
                            active
                              ? {
                                  borderColor: platform.accent,
                                  color: platform.accent,
                                }
                              : undefined
                          }
                        >
                          {item.creatorName || "Creator"}
                          <span>{t("studio.quizPanel")}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <h1>{t("studio.streamerCenter")}</h1>
            )}
          </div>
          {canEnterStudio && (
            <div className="studio-head-actions">
              {canUseCreatorTools && (
                <button
                  className="outline-pill studio-community-open"
                  type="button"
                  onClick={() => {
                    setCommunityError("");
                    setCommunityModalOpen(true);
                  }}
                >
                  <Users aria-hidden="true" />
                  {t("studio.createCommunity")}
                </button>
              )}
              {canManageStudioModerators && (
                <button
                  className="feed-refresh-icon"
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label={t("studio.moderatorSettings")}
                >
                  <Settings aria-hidden="true" />
                </button>
              )}
              <button
                className="feed-refresh-icon"
                type="button"
                disabled={isLoading}
                onClick={() => void refreshAll()}
                aria-label={t("studio.refresh")}
              >
                <RefreshCw aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {!canEnterStudio && (
          <article className="sponsor-panel wallet-verification-panel studio-status-banner">
            <BadgeCheck aria-hidden="true" />
            <div>
              <p className="eyebrow">{t("studio.creatorApproval.eyebrow")}</p>
              <h2>
                {identityStatus === "pending"
                  ? t("studio.creatorApproval.pending")
                  : identityStatus === "rejected"
                    ? t("studio.creatorApproval.rejected")
                    : t("studio.creatorApproval.required")}
              </h2>
              <p className="copy">{t("studio.creatorApproval.copy")}</p>
              <Link className="post-button" href="/store">
                {t("studio.creatorApproval.goWallet")}
              </Link>
            </div>
          </article>
        )}

        {canEnterStudio && (
          <>
            {canUseFullStudio && channelMissing && (
              <article className="studio-channel-alert" role="alert">
                <AlertCircle aria-hidden="true" />
                <div>
                  <h2>{t("studio.channelMissing.title")}</h2>
                  <p className="copy">{t("studio.channelMissing.copy")}</p>
                  <div className="studio-connection-gate-actions">
                    <button
                      className="post-button"
                      type="button"
                      onClick={() => void startProviderConnection("kick")}
                    >
                      {t("studio.connectKick")}
                    </button>
                    <button
                      className="outline-pill"
                      type="button"
                      onClick={() => void startProviderConnection("twitch")}
                    >
                      {t("studio.connectTwitch")}
                    </button>
                  </div>
                </div>
              </article>
            )}

            {canUseFullStudio && !channelMissing && connection.code !== "connected" && (
              <article className="studio-channel-alert" role="alert">
                <AlertCircle aria-hidden="true" />
                <div>
                  <h2>{connection.label}</h2>
                  <p className="copy">{connection.detail}</p>
                  {platform.id === "kick" && (
                    <p className="copy">
                      {t("studio.kickChatStatus")}:{" "}
                      <strong>{chatRuntime?.status ?? "starting"}</strong>
                      {chatRuntime?.lastError ? ` · ${chatRuntime.lastError}` : ""}
                    </p>
                  )}
                </div>
              </article>
            )}

            {status && (
              <p className="feed-warning studio-status-inline" role="alert">
                {status}
              </p>
            )}

            <div className="studio-tabs-bar" role="tablist">
              {visibleTabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`studio-tab-btn${active ? " active" : ""}`}
                    style={
                      active
                        ? {
                            borderBottomColor: platform.accent,
                            color: "#e7e9ea",
                          }
                        : undefined
                    }
                    onClick={() => setTab(item.id)}
                  >
                    <Icon aria-hidden="true" />
                    {item.label}
                    {item.id === "links" && counts.pending > 0
                      ? ` (${counts.pending})`
                      : ""}
                  </button>
                );
              })}
            </div>

            <div className="studio-tab-panel">
              <StudioOverviewPanelView model={model} />
              <StudioLinksPanelView model={model} />
              <StudioQuizPanelView model={model} />
            </div>

            <StudioSettingsModalView model={model} />
            <StudioCommunityModalView model={model} />
            <FeedbackModal
              open={Boolean(feedbackModal)}
              title={feedbackModal?.title ?? ""}
              message={feedbackModal?.message ?? ""}
              tone={feedbackModal?.tone}
              onClose={() => setFeedbackModal(null)}
            />
          </>
        )}
      </div>
    </StudioLayout>
  );
}
