"use client";

import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  ExternalLink,
  Flag,
  Flame,
  ListMusic,
  MessageCircle,
  Repeat2,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import MentionText from "../../../components/MentionText";
import { FireSupportModal } from "../../../components/feed/FireSupportModal";
import { FeedQuoteCard } from "../../../components/feed/FeedQuoteCard";
import LinkPreviewCard, {
  extractPreviewUrls,
} from "../../../components/feed/LinkPreviewCard";
import SocialLayout from "../../../components/layout/SocialLayout";
import { getSpotifyLabel } from "../../../lib/platformApis/spotify";
import { getProfilePath } from "../../../lib/profile/profilePath";
import type { FeedPost } from "../../../util/feed/feedDetailUtils";
import { FeedCommentsView } from "./FeedCommentsView";

type FeedDetailPageViewModel = Record<string, any> & {
  post: FeedPost | null;
};

export function FeedDetailPageView({ model }: { model: FeedDetailPageViewModel }) {
  const {
    canDeletePost,
    closeReport,
    closeSupport,
    currentPhoto,
    deletePost,
    error,
    formatTime,
    hasReported,
    isLoading,
    isReportOpen,
    isReporting,
    isSupportOpen,
    isSupporting,
    openReport,
    openSupport,
    pollBusyKey,
    post,
    react,
    reportPost,
    reportReason,
    setReportReason,
    setSupportAmount,
    setSupportError,
    setSupportFeedback,
    sharePost,
    supportAmount,
    supportError,
    supportFeedback,
    supportPresets,
    supportPost,
    user,
    votePoll,
  } = model;
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const postPhoto =
    post && !profileImageFailed
      ? post.authorId === user?.uid
        ? post.authorPhoto || currentPhoto
        : post.authorPhoto
      : "";

  function quoteCurrentPost() {
    if (!post) return;
    if (!user) {
      window.location.assign(
        `/login?next=${encodeURIComponent(window.location.pathname)}`,
      );
      return;
    }
    window.sessionStorage.setItem("meydan:quote-post", JSON.stringify(post));
    window.location.assign("/feed");
  }

  function renderPoll() {
    if (!post?.poll) return null;
    const totalVotes = post.poll.totalVotes || 0;

    return (
      <div className="feed-poll" aria-label="Anket">
        <strong>
          <BarChart3 aria-hidden="true" />
          {post.poll.question}
        </strong>
        <div className="feed-poll-options">
          {post.poll.options.map((option) => {
            const percent =
              totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0;
            const selected = post.poll?.viewerOptionId === option.id;
            return (
              <button
                className={selected ? "selected" : ""}
                type="button"
                key={option.id}
                disabled={pollBusyKey === `${post.id}:${option.id}`}
                onClick={() => void votePoll(option.id)}
              >
                {/* Detay sayfasinda da tek oy kuralini UI'da ayni barla anlatıyoruz. */}
                <span style={{ width: `${percent}%` }} aria-hidden="true" />
                <b>{option.text}</b>
                <small>{percent}%</small>
              </button>
            );
          })}
        </div>
        <em>{totalVotes} oy</em>
      </div>
    );
  }

  function renderAuthorVerifiedBadge(post: any) {
    const canShowVerified =
      post.authorIsAdmin ||
      post.authorRole === "admin" ||
      post.authorRole === "influencer";
    if (!canShowVerified) return null;
    return (
      <span
        className="badge-chip badge-alevi"
        title="Onaylı hesap"
        aria-label="Onaylı hesap"
      >
        <BadgeCheck aria-hidden="true" />
      </span>
    );
  }

  return (
    <SocialLayout requireAuth={false}>
      <section className="feed-page">
        <div className="feed-title detail-title">
          <Link className="back-link" href="/feed">
            <ArrowLeft aria-hidden="true" />
          </Link>
          <div>
            <p className="eyebrow">Detay</p>
            <h1>Yorumlar</h1>
          </div>
        </div>

        {error && <p className="error detail-error">{error}</p>}

        {supportFeedback && (
          <div className="feed-alert feed-alert-success" role="status">
            <Sparkles aria-hidden="true" />
            <div>
              <strong>Destek gönderildi</strong>
              <p>{supportFeedback}</p>
            </div>
            <button type="button" onClick={() => setSupportFeedback("")}>
              Kapat
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="detail-loading" aria-live="polite">
            <div className="loading-orbit" />
            <div className="skeleton-post">
              <span />
              <div>
                <i />
                <i />
                <i />
              </div>
            </div>
            <p>Paylasim yükleniyor...</p>
          </div>
        ) : post ? (
          <div className="detail-content loaded">
            <article className="social-post detail-post">
              <Link
                className="social-avatar"
                href={getProfilePath({
                  uid: post.authorId,
                  username: post.authorUsername,
                })}
              >
                {postPhoto ? (
                  <img
                    src={postPhoto}
                    alt={post.authorName}
                    referrerPolicy="no-referrer"
                    onError={() => setProfileImageFailed(true)}
                  />
                ) : (
                  post.authorName.charAt(0)
                )}
              </Link>
              <div>
                <div className="post-meta">
                  <Link
                    href={getProfilePath({
                      uid: post.authorId,
                      username: post.authorUsername,
                    })}
                  >
                    <strong>{post.authorName}</strong>
                  </Link>
                  {renderAuthorVerifiedBadge(post)}
                  <span>{formatTime(post.createdAt)}</span>
                </div>
                {post.text && (
                  <p>
                    <MentionText text={post.text} mentions={post.mentions} />
                  </p>
                )}
                {extractPreviewUrls(post.text).map((url) => (
                  <LinkPreviewCard key={url} url={url} />
                ))}
                {post.imageUrl && (
                  <img
                    className="post-image"
                    src={post.imageUrl}
                    alt={`${post.authorName} gorseli`}
                    loading="lazy"
                  />
                )}
                {post.quote && <FeedQuoteCard quote={post.quote} />}
                {post.spotifyPlaylist && (
                  <div className="spotify-card">
                    <div className="spotify-card-head">
                      <span>
                        <ListMusic aria-hidden="true" />
                        {getSpotifyLabel(post.spotifyPlaylist)}
                      </span>
                      <a
                        href={post.spotifyPlaylist.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Spotify'da ac"
                      >
                        <ExternalLink aria-hidden="true" />
                      </a>
                    </div>
                    <iframe
                      title={`${post.authorName} ${getSpotifyLabel(post.spotifyPlaylist)}`}
                      src={post.spotifyPlaylist.embedUrl}
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                    />
                  </div>
                )}
                {renderPoll()}
                <div className="post-stats">
                  <button
                    className={
                      post.viewerReaction === "like" ? "reaction-active like" : ""
                    }
                    type="button"
                    onClick={react}
                  >
                    <Flame aria-hidden="true" />
                    {post.likes}
                  </button>
                  <a href="#comments" aria-label="Yorumlar" title="Yorumlar">
                    <MessageCircle aria-hidden="true" />
                    {post.replies}
                  </a>
                  <button
                    type="button"
                    aria-label="Alintila"
                    title="Alintila"
                    onClick={quoteCurrentPost}
                  >
                    <Repeat2 aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Paylas" onClick={sharePost}>
                    <Share2 aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Fire destegi gonder"
                    title="Fire destegi gonder"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      openSupport();
                    }}
                  >
                    <Sparkles aria-hidden="true" />
                    {post.supportTotal ?? 0}
                  </button>
                  <button
                    className={
                      hasReported ? "report-action report-sent" : "report-action"
                    }
                    type="button"
                    aria-label={hasReported ? "Sikayet alindi" : "Sikayet et"}
                    title={hasReported ? "Sikayet alindi" : "Sikayet et"}
                    disabled={hasReported}
                    onClick={openReport}
                  >
                    <Flag aria-hidden="true" />
                  </button>
                  {canDeletePost() && (
                    <button
                      className="danger-inline"
                      type="button"
                      aria-label="Gonderiyi sil"
                      title="Gonderiyi sil"
                      onClick={() => void deletePost()}
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </article>

            <div id="comments">
              <FeedCommentsView model={{ ...model, post }} />
            </div>
          </div>
        ) : (
          <p className="feed-warning detail-empty">
            Paylasim silinmiş galiba veya bulunamadı.
          </p>
        )}
        {post && isReportOpen && (
          <div className="report-modal-backdrop" onClick={closeReport}>
            <form
              className="report-modal"
              onClick={(event) => event.stopPropagation()}
              onSubmit={(event) => {
                event.preventDefault();
                void reportPost();
              }}
            >
              <div className="report-modal-head">
                <div>
                  <span className="eyebrow">Topluluk güvenliği</span>
                  <h2>Paylasimi şikayet et</h2>
                </div>
                <button type="button" aria-label="Kapat" onClick={closeReport}>
                  <X aria-hidden="true" />
                </button>
              </div>
              <textarea
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                maxLength={500}
                placeholder="Neden şikayet ettigini kisaca anlat"
                autoFocus
              />
              <div className="report-modal-actions">
                <span>{500 - reportReason.length}</span>
                <button
                  className="post-button"
                  type="submit"
                  disabled={reportReason.trim().length < 6 || isReporting}
                >
                  <Flag aria-hidden="true" />
                  {isReporting ? "Gönderiliyor..." : "Şikayeti gonder"}
                </button>
              </div>
            </form>
          </div>
        )}
        {post && isSupportOpen && (
          <FireSupportModal
            amount={supportAmount}
            busy={isSupporting}
            canSubmit={Boolean(user && post.authorId !== user.uid)}
            error={supportError}
            onAmountChange={(amount) => {
              setSupportAmount(amount);
              setSupportError(
                post.authorId === user?.uid
                  ? "Kendi paylaşımına Fire gönderemezsin."
                  : "",
              );
            }}
            onClose={closeSupport}
            onSubmit={() => void supportPost()}
            presets={supportPresets}
            targetName={post.authorName}
          />
        )}
      </section>
    </SocialLayout>
  );
}
