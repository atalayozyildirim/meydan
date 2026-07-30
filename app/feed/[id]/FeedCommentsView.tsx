"use client";

import {
  ExternalLink,
  Film,
  Flame,
  ListMusic,
  LoaderCircle,
  MessageCircle,
  Repeat2,
  Send,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import MentionText from "../../../components/MentionText";
import {
  FeedQuoteCard,
  splitLegacyInlineQuote,
} from "../../../components/feed/FeedQuoteCard";
import { PostSupportLeaderboard } from "../../../components/feed/PostSupportLeaderboard";
import LinkPreviewCard, {
  extractPreviewUrls,
} from "../../../components/feed/LinkPreviewCard";
import GifPickerModal from "../../../components/modal/GifPickerModal";
import { getSpotifyLabel, getSpotifyPlaylist } from "../../../lib/platformApis/spotify";
import { getProfilePath } from "../../../lib/profile/profilePath";
import type {
  FeedComment,
  FeedCommentReply,
  FeedPost,
} from "../../../util/feed/feedDetailUtils";

type FeedCommentsViewModel = Record<string, any> & {
  post: FeedPost;
};

export function FeedCommentsView({ model }: { model: FeedCommentsViewModel }) {
  const {
    comment,
    commentGifOpen,
    commentQuoteTarget,
    currentPhoto,
    isCommenting,
    post,
    profile,
    safeCommentGifUrl,
    sendComment,
    setComment,
    setCommentGifOpen,
    setCommentGifUrl,
    setCommentQuoteTarget,
    user,
  } = model;
  return (
    <>
      {user ? (
        <article className="social-composer comment-composer">
          <div className="social-avatar">
            {currentPhoto ? (
              <img src={currentPhoto} alt="Profil" referrerPolicy="no-referrer" />
            ) : (
              (profile?.displayName || "E").charAt(0)
            )}
          </div>
          <div>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder="Yanıtını yaz"
              maxLength={280}
              disabled={isCommenting}
              aria-busy={isCommenting}
            />
            {getSpotifyPlaylist(comment) && (
              <div className="spotify-auto-preview">
                <ListMusic aria-hidden="true" />
                {getSpotifyLabel(getSpotifyPlaylist(comment))} otomatik eklenecek
              </div>
            )}
            {commentQuoteTarget && (
              <FeedQuoteCard
                quote={commentQuoteTarget}
                className="composer-quote-card"
                onRemove={() => setCommentQuoteTarget(null)}
              />
            )}
            <GifPickerModal
              open={commentGifOpen}
              selectedUrl={safeCommentGifUrl}
              title="Yoruma GIF ekle"
              onClose={() => setCommentGifOpen(false)}
              onSelect={(gif) => setCommentGifUrl(gif.url)}
            />
            {safeCommentGifUrl && (
              <div className="selected-gif-row">
                <img src={safeCommentGifUrl} alt="Secilen GIF" />
                <button
                  type="button"
                  onClick={() => setCommentGifUrl("")}
                  disabled={isCommenting}
                >
                  <X aria-hidden="true" />
                  Kaldir
                </button>
              </div>
            )}
            <div className="composer-actions">
              <button
                type="button"
                aria-label="Yoruma GIF ekle"
                className={commentGifOpen ? "tool-button active" : "tool-button"}
                onClick={() => setCommentGifOpen(!commentGifOpen)}
                disabled={isCommenting}
              >
                <Film aria-hidden="true" />
              </button>
              <span>{280 - comment.length}</span>
              <button
                className="post-button"
                type="button"
                disabled={isCommenting || (!comment.trim() && !safeCommentGifUrl)}
                onClick={sendComment}
              >
                {isCommenting ? (
                  <LoaderCircle className="is-spinning" aria-hidden="true" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                {isCommenting ? "Gönderiliyor..." : "Yanıtla"}
              </button>
            </div>
            {isCommenting && (
              <p className="composer-status" role="status" aria-live="polite">
                Yorum gönderiliyor, güvenlik kontrolü yapılıyor.
              </p>
            )}
          </div>
        </article>
      ) : (
        <article className="public-feed-banner">
          <strong>Yorum yapmak icin giris yap.</strong>
          <span>Paylaşımı herkes okuyabilir; etkileşim için hesap gerekli.</span>
          <Link
            className="post-button"
            href={`/login?next=${encodeURIComponent(`/feed/${post.id}`)}`}
          >
            Giriş yap
          </Link>
        </article>
      )}

      <PostSupportLeaderboard
        leaders={post.supportLeaderboard}
        supportTotal={post.supportTotal}
      />

      <div className="social-feed-list">
        {(post.comments ?? []).map((item) => (
          <CommentItem key={item.id} item={item} model={model} />
        ))}
      </div>
    </>
  );
}

function CommentItem({
  item,
  model,
}: {
  item: FeedComment;
  model: FeedCommentsViewModel;
}) {
  const {
    canDeleteComments,
    deleteComment,
    formatTime,
    likeComment,
    openReplyComposer,
    quoteComment,
    replyGifOpen,
    replySendingId,
    replyTargetId,
    replyText,
    safeReplyGifUrl,
    sendCommentReply,
    setReplyGifOpen,
    setReplyGifUrl,
    setReplyText,
    user,
  } = model;
  const rendered = splitLegacyInlineQuote(item.text ?? "");
  const authorPath = getProfilePath({
    uid: item.authorId,
    username: item.authorUsername,
  });
  return (
    <article className="social-post">
      <Link className="social-avatar" href={authorPath}>
        {item.authorPhoto ? (
          <img
            src={item.authorPhoto}
            alt={item.authorName}
            referrerPolicy="no-referrer"
          />
        ) : (
          item.authorName.charAt(0)
        )}
      </Link>
      <div>
        <div className="post-meta">
          <Link href={authorPath}>
            <strong>{item.authorName}</strong>
          </Link>
          <span>{formatTime(item.createdAt)}</span>
        </div>
        {(item.quote || rendered.quote) && (
          <FeedQuoteCard quote={item.quote ?? rendered.quote!} />
        )}
        {rendered.text && (
          <p>
            <MentionText text={rendered.text} mentions={item.mentions} />
          </p>
        )}
        {extractPreviewUrls(item.text).map((url) => (
          <LinkPreviewCard key={url} url={url} />
        ))}
        {item.gifUrl && (
          <img
            className="post-image comment-gif"
            src={item.gifUrl}
            alt={`${item.authorName} GIF`}
            loading="lazy"
          />
        )}
        {item.spotifyPlaylist && (
          <div className="spotify-card">
            <div className="spotify-card-head">
              <span>
                <ListMusic aria-hidden="true" />
                {getSpotifyLabel(item.spotifyPlaylist)}
              </span>
              <a
                href={item.spotifyPlaylist.url}
                target="_blank"
                rel="noreferrer"
                aria-label="Spotify'da ac"
              >
                <ExternalLink aria-hidden="true" />
              </a>
            </div>
            <iframe
              title={`${item.authorName} ${getSpotifyLabel(item.spotifyPlaylist)}`}
              src={item.spotifyPlaylist.embedUrl}
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
          </div>
        )}
        <div className="comment-actions">
          <button
            className={item.viewerReaction === "like" ? "reaction-active like" : ""}
            type="button"
            disabled={!user}
            title={user ? "Yorumu begen" : "Yorumu begenmek icin giris yap"}
            onClick={() => void likeComment(item.id)}
          >
            <Flame aria-hidden="true" />
            {item.likes ?? 0}
          </button>
          <button
            type="button"
            disabled={!user}
            aria-label="Yoruma cevap yaz"
            title={user ? "Yoruma cevap yaz" : "Cevap yazmak icin giris yap"}
            onClick={() => openReplyComposer(item.id)}
          >
            <MessageCircle aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!user || !item.text}
            aria-label="Yorumu alintila"
            title={user ? "Yorumu alintila" : "Alinti icin giris yap"}
            onClick={() => quoteComment(item)}
          >
            <Repeat2 aria-hidden="true" />
          </button>
          {canDeleteComments() && (
            <button
              className="danger-inline"
              type="button"
              title="Yorumu sil"
              aria-label="Yorumu sil"
              onClick={() => void deleteComment(item.id)}
            >
              <Trash2 aria-hidden="true" />
            </button>
          )}
        </div>
        {replyTargetId === item.id && user && (
          <div className="comment-reply-composer">
            <textarea
              value={replyText}
              onChange={(event) => setReplyText(event.target.value)}
              maxLength={220}
              placeholder={`${item.authorName} yorumuna yanit yaz`}
              disabled={replySendingId === item.id}
              aria-busy={replySendingId === item.id}
            />
            {getSpotifyPlaylist(replyText) && (
              <div className="spotify-auto-preview">
                <ListMusic aria-hidden="true" />
                {getSpotifyLabel(getSpotifyPlaylist(replyText))} otomatik eklenecek
              </div>
            )}
            <GifPickerModal
              open={replyGifOpen}
              selectedUrl={safeReplyGifUrl}
              title="Cevaba GIF ekle"
              onClose={() => setReplyGifOpen(false)}
              onSelect={(gif) => setReplyGifUrl(gif.url)}
            />
            {safeReplyGifUrl && (
              <div className="selected-gif-row">
                <img src={safeReplyGifUrl} alt="Secilen GIF" />
                <button
                  type="button"
                  onClick={() => setReplyGifUrl("")}
                  disabled={replySendingId === item.id}
                >
                  <X aria-hidden="true" />
                  Kaldir
                </button>
              </div>
            )}
            <div className="composer-actions">
              <button
                type="button"
                aria-label="Cevaba GIF ekle"
                className={replyGifOpen ? "tool-button active" : "tool-button"}
                onClick={() => setReplyGifOpen(!replyGifOpen)}
                disabled={replySendingId === item.id}
              >
                <Film aria-hidden="true" />
              </button>
              <span>{220 - replyText.length}</span>
              <button
                className="post-button"
                type="button"
                disabled={
                  replySendingId === item.id || (!replyText.trim() && !safeReplyGifUrl)
                }
                onClick={() => void sendCommentReply(item.id)}
              >
                {replySendingId === item.id ? (
                  <LoaderCircle className="is-spinning" aria-hidden="true" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                {replySendingId === item.id ? "Gönderiliyor..." : "Cevapla"}
              </button>
            </div>
            {replySendingId === item.id && (
              <p className="composer-status" role="status" aria-live="polite">
                Yanıt gönderiliyor, güvenlik kontrolü yapılıyor.
              </p>
            )}
          </div>
        )}
        {Boolean(item.replies?.length) && (
          <div className="comment-replies">
            {item.replies?.map((reply) => (
              <ReplyItem
                key={reply.id}
                reply={reply}
                parentId={item.id}
                model={model}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function ReplyItem({
  reply,
  parentId,
  model,
}: {
  reply: FeedCommentReply;
  parentId: string;
  model: FeedCommentsViewModel;
}) {
  const {
    canDeleteComments,
    deleteComment,
    formatTime,
    likeComment,
    quoteComment,
    user,
  } = model;
  const rendered = splitLegacyInlineQuote(reply.text ?? "");
  const authorPath = getProfilePath({
    uid: reply.authorId,
    username: reply.authorUsername,
  });
  return (
    <article className="comment-reply">
      <Link className="reply-avatar" href={authorPath}>
        {reply.authorPhoto ? (
          <img
            src={reply.authorPhoto}
            alt={reply.authorName}
            referrerPolicy="no-referrer"
          />
        ) : (
          reply.authorName.charAt(0)
        )}
      </Link>
      <div>
        <div className="post-meta">
          <Link href={authorPath}>
            <strong>{reply.authorName}</strong>
          </Link>
          <span>{formatTime(reply.createdAt)}</span>
        </div>
        {(reply.quote || rendered.quote) && (
          <FeedQuoteCard quote={reply.quote ?? rendered.quote!} />
        )}
        {rendered.text && (
          <p>
            <MentionText text={rendered.text} mentions={reply.mentions} />
          </p>
        )}
        {extractPreviewUrls(reply.text).map((url) => (
          <LinkPreviewCard key={url} url={url} />
        ))}
        {reply.gifUrl && (
          <img
            className="post-image comment-gif"
            src={reply.gifUrl}
            alt={`${reply.authorName} GIF`}
            loading="lazy"
          />
        )}
        {reply.spotifyPlaylist && (
          <div className="spotify-card">
            <div className="spotify-card-head">
              <span>
                <ListMusic aria-hidden="true" />
                {getSpotifyLabel(reply.spotifyPlaylist)}
              </span>
              <a
                href={reply.spotifyPlaylist.url}
                target="_blank"
                rel="noreferrer"
                aria-label="Spotify'da ac"
              >
                <ExternalLink aria-hidden="true" />
              </a>
            </div>
            <iframe
              title={`${reply.authorName} ${getSpotifyLabel(reply.spotifyPlaylist)}`}
              src={reply.spotifyPlaylist.embedUrl}
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
          </div>
        )}
        <div className="comment-actions reply-actions">
          <button
            className={reply.viewerReaction === "like" ? "reaction-active like" : ""}
            type="button"
            disabled={!user}
            title={user ? "Yaniti begen" : "Yaniti begenmek icin giris yap"}
            onClick={() => void likeComment(parentId, reply.id)}
          >
            <Flame aria-hidden="true" />
            {reply.likes ?? 0}
          </button>
          <button
            type="button"
            disabled={!user || !reply.text}
            aria-label="Yaniti alintila"
            title={user ? "Yaniti alintila" : "Alinti icin giris yap"}
            onClick={() => quoteComment(reply)}
          >
            <Repeat2 aria-hidden="true" />
          </button>
          {canDeleteComments() && (
            <button
              className="danger-inline"
              type="button"
              title="Yaniti sil"
              aria-label="Yaniti sil"
              onClick={() => void deleteComment(parentId, reply.id)}
            >
              <Trash2 aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
