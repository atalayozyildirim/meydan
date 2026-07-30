"use client";

import {
  Flag,
  Flame,
  MessageCircle,
  Repeat2,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import MentionText from "../../components/MentionText";
import { FeedQuoteCard } from "../../components/feed/FeedQuoteCard";
import LinkPreviewCard, {
  extractPreviewUrls,
} from "../../components/feed/LinkPreviewCard";
import { getProfilePath } from "../../lib/profile/profilePath";
import type { FeedPost } from "../../util/communities/types";
import type { CommunitiesPageContentViewModel } from "./communityViewTypes";

type CommunityPostCardProps = {
  post: FeedPost;
  model: CommunitiesPageContentViewModel;
};

export function CommunityPostCard({ post, model }: CommunityPostCardProps) {
  const {
    activeCommunity,
    handleDeletePost,
    handleLike,
    handleQuotePost,
    handleSharePost,
    handleVotePoll,
    pollBusyKey,
    profile,
    setReportReason,
    setReportTarget,
    setSupportAmount,
    setSupportTarget,
    supportPresets,
    user,
  } = model;
  const isAdminProfile = profile?.isAdmin || profile?.role === "admin";
  const canDelete =
    activeCommunity?.creatorId === user?.uid ||
    post.authorId === user?.uid ||
    isAdminProfile;
  const authorPath = getProfilePath({
    uid: post.authorId,
    username: post.authorUsername,
  });

  return (
    <article className="community-post">
      <Link className="community-post-avatar" href={authorPath}>
        {post.authorPhoto ? (
          <img src={post.authorPhoto} alt={post.authorName} />
        ) : (
          (post.authorName || "M").charAt(0).toUpperCase()
        )}
      </Link>
      <div className="community-post-content">
        <div className="community-post-header">
          <div className="community-post-meta">
            <Link className="community-post-author" href={authorPath}>
              {post.authorName}
            </Link>
            <span className="community-post-time">
              {post.createdAt
                ? new Date(post.createdAt).toLocaleDateString("tr-TR")
                : ""}
            </span>
          </div>
          {canDelete && (
            <button
              className="community-post-delete"
              onClick={() => handleDeletePost(post.id)}
              title="Sil"
              type="button"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
        <div className="community-post-body">
          <MentionText text={post.text || ""} />
        </div>
        {extractPreviewUrls(post.text).map((url) => (
          <LinkPreviewCard key={url} url={url} />
        ))}
        {post.imageUrl && (
          <div className="community-post-image">
            <img src={post.imageUrl} alt="Paylaşım görseli" />
          </div>
        )}
        {post.quote && <FeedQuoteCard quote={post.quote} />}
        <PostPoll post={post} onVote={handleVotePoll} busyKey={pollBusyKey} />
        <div className="community-post-footer">
          <button
            type="button"
            className={`community-post-reaction ${
              post.viewerReaction === "like" ? "active" : ""
            }`}
            onClick={() => handleLike(post.id)}
          >
            <Flame size={14} />
            <span>{post.likes}</span>
          </button>
          <Link
            className="community-post-reaction"
            href={`/feed/${post.id}`}
            title="Yorumlar"
          >
            <MessageCircle size={14} />
            <span>{post.replies ?? 0}</span>
          </Link>
          <button
            type="button"
            className="community-post-reaction"
            onClick={() => handleQuotePost(post)}
            title="Alintila"
          >
            <Repeat2 size={14} />
          </button>
          <button
            type="button"
            className="community-post-reaction"
            onClick={() => handleSharePost(post)}
            title="Paylas"
          >
            <Share2 size={14} />
          </button>
          <button
            type="button"
            className="community-post-reaction"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setSupportTarget(post);
              setSupportAmount(supportPresets[0] ?? 10);
            }}
            title="Fire destegi gonder"
          >
            <Sparkles size={14} />
            <span>{post.supportTotal ?? 0}</span>
          </button>
          <button
            type="button"
            className="community-post-reaction"
            onClick={() => {
              setReportTarget(post);
              setReportReason("");
            }}
            title="Şikayet et"
          >
            <Flag size={14} />
          </button>
        </div>
      </div>
    </article>
  );
}

function PostPoll({
  busyKey,
  onVote,
  post,
}: {
  busyKey?: string;
  onVote: (postId: string, optionId: string) => void | Promise<void>;
  post: FeedPost;
}) {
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
              disabled={busyKey === `${post.id}:${option.id}`}
              onClick={() => void onVote(post.id, option.id)}
            >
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
