"use client";

import {
  AlertCircle,
  BadgeCheck,
  ExternalLink,
  Flag,
  Flame,
  ListMusic,
  MessageCircle,
  Repeat2,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import MentionText from "../../components/MentionText";
import AdSenseSlot from "../../components/adsense/AdSenseSlot";
import { FireSupportModal } from "../../components/feed/FireSupportModal";
import { FeedQuoteCard } from "../../components/feed/FeedQuoteCard";
import LinkPreviewCard, {
  extractPreviewUrls,
} from "../../components/feed/LinkPreviewCard";
import SocialLayout from "../../components/layout/SocialLayout";
import { getSpotifyLabel } from "../../lib/platformApis/spotify";
import { FeedComposerView } from "./FeedComposerView";
import type { FeedPost } from "./feedPageUtils";
import { getProfilePath } from "../../lib/profile/profilePath";

type FeedPageViewModel = Record<string, any> & {
  pollOptions: string[];
  posts: FeedPost[];
};

export function FeedPageView({ model }: { model: FeedPageViewModel }) {
  const {
    canModerate,
    canInteract,
    changeFeedSource,
    closeReport,
    closeSupport,
    currentPhoto,
    deletePost,
    error,
    feedLoveNote,
    feedSource,
    fireBurst,
    followBusyAuthorId,
    formatTime,
    hasMore,
    isLoading,
    isReporting,
    isSupporting,
    loadFeed,
    loadMoreRef,
    mongoConfigured,
    openReport,
    openSupport,
    pollBusyKey,
    posts,
    quotePost,
    reactToPost,
    reportPost,
    reportReason,
    reportTarget,
    reportedPostIds,
    setReportReason,
    setSupportAmount,
    setSupportError,
    setSupportFeedback,
    sharePost,
    shouldShowAd,
    supportAmount,
    supportError,
    supportFeedback,
    supportPresets,
    supportPost,
    supportTarget,
    t,
    toggleFollow,
    user,
    votePoll,
  } = model;
  const [failedAvatarKeys, setFailedAvatarKeys] = useState<Set<string>>(new Set());
  function avatarKey(authorId: string, photo?: string) {
    return `${authorId}:${photo || ""}`;
  }
  function avatarPhoto(post: FeedPost) {
    const photo =
      post.authorId === user?.uid ? post.authorPhoto || currentPhoto : post.authorPhoto;
    return photo && !failedAvatarKeys.has(avatarKey(post.authorId, photo)) ? photo : "";
  }
  function renderPoll(post: FeedPost) {
    if (!post.poll) return null;
    const totalVotes = post.poll.totalVotes || 0;

    return (
      <div className="feed-poll" aria-label="Anket">
        <strong>{post.poll.question}</strong>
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
                onClick={() => void votePoll(post.id, option.id)}
              >
                {/* Yuzde barini button icinde tutuyoruz; oy sonrasi layout ziplamiyor. */}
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

  function profilePathFor(post: FeedPost) {
    return getProfilePath({ uid: post.authorId, username: post.authorUsername });
  }

  return (
    <SocialLayout requireAuth={false}>
      <section className="feed-page">
        <div className="feed-title">
          <div>
            <p className="eyebrow">Sosyal akış</p>
            <h1>Feed</h1>
            <p className="feed-love-note">{feedLoveNote}</p>
          </div>
          <button
            className="feed-refresh-icon"
            type="button"
            disabled={isLoading}
            onClick={() => loadFeed(null)}
            aria-label="Feed'i yenile"
          >
            <RefreshCw aria-hidden="true" />
          </button>
        </div>

        <div className="feed-source-tabs" role="tablist" aria-label="Feed kaynagi">
          <button
            className={feedSource === "explore" ? "active" : ""}
            type="button"
            role="tab"
            aria-selected={feedSource === "explore"}
            onClick={() => changeFeedSource("explore")}
          >
            Keşfet
          </button>
          <button
            className={feedSource === "following" ? "active" : ""}
            type="button"
            role="tab"
            aria-selected={feedSource === "following"}
            disabled={!canInteract}
            title={
              canInteract
                ? "Takip ettiklerin"
                : "Takip akışı için giriş ve hesap onayı gerekli"
            }
            onClick={() => changeFeedSource("following")}
          >
            Takip edilen
          </button>
        </div>

        {!mongoConfigured && (
          <p className="feed-warning">Sunucu yarrra yemiş . sonra tekrar gel</p>
        )}

        <FeedComposerView model={model} />

        <AdSenseSlot placement="feedTop" className="feed-top-ad" />

        {error && (
          <div className="feed-alert" role="status">
            <AlertCircle aria-hidden="true" />
            <div>
              <strong>Akış yenilenemedi</strong>
              <p>{error}</p>
            </div>
            <button type="button" onClick={() => loadFeed(null)}>
              Tekrar dene
            </button>
          </div>
        )}

        {supportFeedback && (
          <div className="feed-alert feed-alert-success" role="status">
            <Sparkles aria-hidden="true" />
            <div>
              <strong>Destek gonderildi</strong>
              <p>{supportFeedback}</p>
            </div>
            <button type="button" onClick={() => setSupportFeedback("")}>
              Kapat
            </button>
          </div>
        )}

        <div className="social-feed-list" aria-live="polite">
          {!isLoading && posts.length === 0 && (
            <section className="feed-empty-state" role="status">
              <h2>
                {feedSource === "following"
                  ? t("feed.followingEmptyTitle")
                  : t("feed.emptyTitle")}
              </h2>
              <p>
                {feedSource === "following"
                  ? t("feed.followingEmptyCopy")
                  : t("feed.emptyCopy")}
              </p>
              {feedSource === "following" ? (
                <button
                  className="post-button"
                  type="button"
                  onClick={() => changeFeedSource("explore")}
                >
                  {t("feed.explore")}
                </button>
              ) : (
                <button
                  className="post-button"
                  type="button"
                  onClick={() => loadFeed(null)}
                >
                  {t("feed.refreshNow")}
                </button>
              )}
            </section>
          )}
          {posts.map((post, index) => (
            <div className="feed-item-wrap" key={post.id}>
              {shouldShowAd(index) && <AdSenseSlot />}
              <article className="social-post">
                {fireBurst?.postId === post.id && (
                  <div className="fire-burst" aria-hidden="true">
                    <span className="fire-burst-orbit">
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="fire-burst-core">
                      <Flame />
                    </span>
                    <strong>+{fireBurst.amount}</strong>
                  </div>
                )}
                <Link className="social-avatar" href={profilePathFor(post)}>
                  {avatarPhoto(post) ? (
                    <img
                      src={avatarPhoto(post)}
                      alt={post.authorName}
                      referrerPolicy="no-referrer"
                      onError={() => {
                        const photo = avatarPhoto(post);
                        if (!photo) return;
                        setFailedAvatarKeys((current) =>
                          new Set(current).add(avatarKey(post.authorId, photo)),
                        );
                      }}
                    />
                  ) : (
                    post.authorName.charAt(0)
                  )}
                </Link>
                <div>
                  <div className="post-meta">
                    <Link href={profilePathFor(post)}>
                      <strong>{post.authorName}</strong>
                    </Link>
                    {renderAuthorVerifiedBadge(post)}
                    {post.authorBoosted && (
                      <span
                        className="badge-chip badge-gold"
                        title="One cikan"
                        aria-label="One cikan profil"
                      >
                        <Sparkles aria-hidden="true" />
                      </span>
                    )}
                    <span>{formatTime(post.createdAt)}</span>
                    {canInteract && user && post.authorId !== user.uid && (
                      <button
                        className="post-follow-button"
                        type="button"
                        disabled={followBusyAuthorId === post.authorId}
                        onClick={() => void toggleFollow(post)}
                      >
                        {post.viewerFollowsAuthor ? (
                          <UserCheck aria-hidden="true" />
                        ) : (
                          <UserPlus aria-hidden="true" />
                        )}
                        {post.viewerFollowsAuthor ? "Takipte" : "Takip et"}
                      </button>
                    )}
                  </div>
                  <Link className="post-body-link" href={`/feed/${post.id}`}>
                    {post.text && (
                      <p>
                        <MentionText
                          text={post.text}
                          mentions={post.mentions}
                          linkMentions={false}
                        />
                      </p>
                    )}
                  </Link>
                  {extractPreviewUrls(post.text).map((url) => (
                    <LinkPreviewCard key={url} url={url} />
                  ))}
                  {post.imageUrl && (
                    <Link className="post-image-link" href={`/feed/${post.id}`}>
                      <img
                        className="post-image"
                        src={post.imageUrl}
                        alt={`${post.authorName} gorseli`}
                        loading="lazy"
                      />
                    </Link>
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
                  {renderPoll(post)}
                  <div className="post-stats">
                    <button
                      className={
                        post.viewerReaction === "like" ? "reaction-active like" : ""
                      }
                      type="button"
                      onClick={() => reactToPost(post.id)}
                    >
                      <Flame aria-hidden="true" />
                      {post.likes}
                    </button>
                    <Link href={`/feed/${post.id}`}>
                      <MessageCircle aria-hidden="true" />
                      {post.replies}
                    </Link>
                    <button
                      type="button"
                      aria-label="Alintila"
                      title="Alintila"
                      onClick={() => quotePost(post)}
                    >
                      <Repeat2 aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Paylas"
                      onClick={() => sharePost(post)}
                    >
                      <Share2 aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Fire destegi gonder"
                      title="Fire destegi gonder"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        openSupport(post);
                      }}
                    >
                      <Sparkles aria-hidden="true" />
                      {post.supportTotal ?? 0}
                    </button>
                    <button
                      className={
                        reportedPostIds.has(post.id)
                          ? "report-action report-sent"
                          : "report-action"
                      }
                      type="button"
                      aria-label={
                        reportedPostIds.has(post.id) ? "Şikayet alindi" : "Şikayet et"
                      }
                      title={
                        reportedPostIds.has(post.id) ? "Şikayet alindi" : "Şikayet et"
                      }
                      disabled={reportedPostIds.has(post.id)}
                      onClick={() => openReport(post)}
                    >
                      <Flag aria-hidden="true" />
                    </button>
                    {(canModerate || post.authorId === user?.uid) && (
                      <button
                        className="danger-inline"
                        type="button"
                        aria-label="Gonderiyi sil"
                        title="Gonderiyi sil"
                        onClick={() => deletePost(post.id)}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            </div>
          ))}
          <div ref={loadMoreRef} className="feed-load-more" aria-live="polite">
            {isLoading && posts.length > 0
              ? "Daha fazla yükleniyor..."
              : hasMore
                ? ""
                : posts.length > 0
                  ? "Gösterilcek başka bir şey yok."
                  : ""}
          </div>
        </div>

        {reportTarget && (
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
                  <p className="eyebrow">Şikayet</p>
                  <h2>Bu paylaşımı bildir</h2>
                </div>
                <button type="button" onClick={closeReport} aria-label="Kapat">
                  <X aria-hidden="true" />
                </button>
              </div>
              <p className="copy">
                Admin ekibi inceleyebilsin diye kisaca ne oldugunu yaz.
              </p>
              <textarea
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                maxLength={500}
                placeholder="Aciklama yaz"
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

        {supportTarget && (
          <FireSupportModal
            amount={supportAmount}
            busy={isSupporting}
            canSubmit={canInteract && supportTarget.authorId !== user?.uid}
            error={supportError}
            onAmountChange={(amount) => {
              setSupportAmount(amount);
              setSupportError(
                supportTarget.authorId === user?.uid
                  ? "Kendi paylaşımına Fire gönderemezsin."
                  : "",
              );
            }}
            onClose={closeSupport}
            onSubmit={() => void supportPost()}
            presets={supportPresets}
            targetName={supportTarget.authorName}
          />
        )}
      </section>
    </SocialLayout>
  );
}
