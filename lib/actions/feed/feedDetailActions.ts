"use client";

import { useEffect } from "react";
import type { FeedPost, FeedRealtimeEvent } from "../../../util/feed/feedDetailUtils";
import { graphqlRequest } from "../../client/graphqlClient";
import { subscribeFeedRealtime } from "../../feedService/feedRealtimeClient";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type FeedDetailActionModel = Record<string, any> & {
  params: { id: string };
  post: FeedPost | null;
  setPost: StateSetter<FeedPost | null>;
  setComment: StateSetter<string>;
  setCommentQuoteTarget: StateSetter<{
    authorName: string;
    text: string;
    sourceId?: string;
  } | null>;
  setReplyTargetId: StateSetter<string>;
};

export function createFeedDetailActions(model: FeedDetailActionModel) {
  const {
    ADD_FEED_COMMENT_MUTATION,
    ADD_FEED_COMMENT_REPLY_MUTATION,
    DELETE_FEED_COMMENT_MUTATION,
    DELETE_FEED_POST_MUTATION,
    LIKE_FEED_COMMENT_MUTATION,
    REACT_TO_FEED_POST_MUTATION,
    REPORT_FEED_POST_MUTATION,
    SUPPORT_FEED_POST_MUTATION,
    VOTE_FEED_POLL_MUTATION,
    canModerate,
    comment,
    commentQuoteTarget,
    currentPhoto,
    hasReported,
    isCommenting,
    isReporting,
    isSupporting,
    loadFeed,
    params,
    post,
    profile,
    refreshProfile,
    replySendingId,
    replyTargetId,
    replyText,
    reportReason,
    safeCommentGifUrl,
    safeReplyGifUrl,
    setComment,
    setCommentGifOpen,
    setCommentGifUrl,
    setCommentQuoteTarget,
    setError,
    setHasReported,
    setIsCommenting,
    setIsLoading,
    setIsReportOpen,
    setIsReporting,
    setIsSupportOpen,
    setIsSupporting,
    setPollBusyKey,
    setPost,
    setReplyGifOpen,
    setReplyGifUrl,
    setReplySendingId,
    setReplyTargetId,
    setReplyText,
    setReportReason,
    setSupportAmount,
    setSupportError,
    setSupportFeedback,
    showSupportFeedback,
    supportAmount,
    supportPresets,
    t,
    user,
  } = model;

  async function react() {
    if (!user || !post) return;
    const data = await graphqlRequest<{
      reactToFeedPost: { post: FeedPost };
    }>(REACT_TO_FEED_POST_MUTATION, {
      input: { id: post.id, userId: user.uid, reaction: "like" },
    });
    setPost(data.reactToFeedPost.post);
  }

  async function votePoll(optionId: string) {
    if (!user || !post?.poll) {
      setError("Ankete oy vermek icin giriş yap.");
      return;
    }
    const busyKey = `${post.id}:${optionId}`;
    setPollBusyKey(busyKey);
    setError("");
    try {
      const data = await graphqlRequest<{
        voteFeedPoll: { post: FeedPost };
      }>(VOTE_FEED_POLL_MUTATION, {
        input: {
          id: post.id,
          userId: user.uid,
          optionId,
        },
      });
      setPost(data.voteFeedPoll.post);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Oy kaydedilemedi.");
    } finally {
      setPollBusyKey("");
    }
  }

  async function sendComment() {
    if (isCommenting || !user || !post || (!comment.trim() && !safeCommentGifUrl))
      return;
    setIsCommenting(true);
    setError("");
    try {
      const data = await graphqlRequest<{
        addFeedComment: { post: FeedPost };
      }>(ADD_FEED_COMMENT_MUTATION, {
        input: {
          id: post.id,
          userId: user.uid,
          text: comment,
          quote: commentQuoteTarget,
          gifUrl: safeCommentGifUrl,
          authorName: profile?.displayName || user.email || "Meydan",
          authorPhoto: currentPhoto,
        },
      });
      setPost(data.addFeedComment.post);
      setComment("");
      setCommentQuoteTarget(null);
      setCommentGifUrl("");
      setCommentGifOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Yorum eklenemedi.");
    } finally {
      setIsCommenting(false);
    }
  }

  async function likeComment(commentId: string, replyId = "") {
    if (!user || !post) return;
    setError("");
    try {
      const data = await graphqlRequest<{
        likeFeedComment: { post: FeedPost };
      }>(LIKE_FEED_COMMENT_MUTATION, {
        input: {
          id: post.id,
          userId: user.uid,
          commentId: replyId || commentId,
          parentCommentId: replyId ? commentId : undefined,
          reaction: "like",
        },
      });
      setPost(data.likeFeedComment.post);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Yorum begenisi kaydedilemedi.",
      );
    }
  }

  async function sendCommentReply(parentCommentId: string) {
    if (replySendingId || !user || !post || (!replyText.trim() && !safeReplyGifUrl))
      return;
    setReplySendingId(parentCommentId);
    setError("");
    try {
      const data = await graphqlRequest<{
        addFeedCommentReply: { post: FeedPost };
      }>(ADD_FEED_COMMENT_REPLY_MUTATION, {
        input: {
          id: post.id,
          userId: user.uid,
          parentCommentId,
          text: replyText,
          gifUrl: safeReplyGifUrl,
          authorName: profile?.displayName || user.email || "Meydan",
          authorPhoto: currentPhoto,
        },
      });
      setPost(data.addFeedCommentReply.post);
      setReplyTargetId("");
      setReplyText("");
      setReplyGifUrl("");
      setReplyGifOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Yoruma cevap eklenemedi.");
    } finally {
      setReplySendingId("");
    }
  }

  function openReplyComposer(commentId: string) {
    setReplyTargetId((current) => (current === commentId ? "" : commentId));
    setReplyText("");
    setReplyGifUrl("");
    setReplyGifOpen(false);
  }

  function quoteComment(item: { authorName?: string; text?: string }) {
    if (!user) return;
    const text = item.text?.trim();
    if (!text) return;
    setCommentQuoteTarget({
      authorName: item.authorName || "Meydan",
      text: text.slice(0, 280),
    });
    setReplyTargetId("");
  }

  function canDeletePost() {
    return Boolean(user && post && (canModerate || post.authorId === user.uid));
  }

  function canDeleteComments() {
    return Boolean(user && post && (canModerate || post.authorId === user.uid));
  }

  async function deletePost() {
    if (!post || !canDeletePost()) return;
    setError("");
    try {
      await graphqlRequest(DELETE_FEED_POST_MUTATION, { id: post.id });
      setPost(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Post silinemedi.");
    }
  }

  async function deleteComment(commentId: string, replyId = "") {
    if (!post || !canDeleteComments()) return;
    setError("");
    try {
      const data = await graphqlRequest<{
        deleteFeedComment: { post: FeedPost };
      }>(DELETE_FEED_COMMENT_MUTATION, {
        input: {
          id: post.id,
          commentId,
          replyId,
        },
      });
      setPost(data.deleteFeedComment.post);
      if (replyTargetId === commentId) setReplyTargetId("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Yorum silinemedi.");
    }
  }

  function openReport() {
    if (!user || !post || hasReported) return;
    setReportReason("");
    setIsReportOpen(true);
  }

  function closeReport() {
    if (isReporting) return;
    setIsReportOpen(false);
    setReportReason("");
  }

  function openSupport() {
    if (!post) return;
    setSupportAmount(supportPresets?.[0] ?? 10);
    setSupportError(
      !user
        ? t("fire.loginRequired")
        : post.authorId === user.uid
          ? "Kendi paylaşımına Fire gönderemezsin."
          : "",
    );
    setIsSupportOpen(true);
  }

  function closeSupport() {
    if (isSupporting) return;
    setIsSupportOpen(false);
    setSupportAmount(10);
    setSupportError("");
  }

  async function supportPost() {
    if (!user || !profile || !post) return;
    if (post.authorId === user.uid) {
      setSupportError("Kendi paylaşımına Fire gönderemezsin.");
      return;
    }
    const sentAmount = supportAmount;
    const supportedAuthor = post.authorName;
    setIsSupporting(true);
    setSupportError("");
    setSupportFeedback("");
    try {
      const data = await graphqlRequest<{
        supportFeedPost: { post: FeedPost };
      }>(SUPPORT_FEED_POST_MUTATION, {
        input: {
          id: post.id,
          userId: user.uid,
          senderName: profile.displayName || user.email || "Silinmiş Hesap",
          amount: supportAmount,
        },
      });
      setPost(data.supportFeedPost.post);
      await refreshProfile();
      setIsSupportOpen(false);
      setSupportAmount(10);
      showSupportFeedback(`${supportedAuthor} için ${sentAmount} Fire gönderildi.`);
    } catch (caught) {
      setSupportError(caught instanceof Error ? caught.message : "Fire gönderilmedi.");
    } finally {
      setIsSupporting(false);
    }
  }

  async function reportPost() {
    const reason = reportReason.trim();
    if (!user || !post || reason.length < 6 || hasReported) return;
    setIsReporting(true);
    setError("");
    try {
      await graphqlRequest(REPORT_FEED_POST_MUTATION, {
        input: {
          reporterId: user.uid,
          reporterName: profile?.displayName || user.email || "Meydan",
          reportedUserId: post.authorId,
          reportedName: post.authorName,
          targetId: post.id,
          targetText: post.text,
          reason,
        },
      });
      setHasReported(true);
      setIsReportOpen(false);
      setReportReason("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Şikayet gönderilmedi.");
    } finally {
      setIsReporting(false);
    }
  }

  async function sharePost() {
    if (!post) return;
    const url = `${window.location.origin}/feed/${post.id}`;
    const title = `${post.authorName} - Meydan`;
    const text = post.text || "Meydan feed paylaşımı";
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showSupportFeedback("Paylasim linki panoya kopyalandi.");
    } catch {
      await navigator.clipboard.writeText(url).catch(() => null);
      showSupportFeedback("Paylasim linki panoya kopyalandi.");
    }
  }

  useEffect(() => {
    setIsLoading(true);
    loadFeed()
      .catch((caught: unknown) =>
        setError(caught instanceof Error ? caught.message : "Paylaşım yüklenmedi."),
      )
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    return subscribeFeedRealtime((event) => {
      let data: Partial<FeedRealtimeEvent>;
      try {
        data = JSON.parse(event.data) as Partial<FeedRealtimeEvent>;
      } catch {
        return;
      }
      if (
        (data.type === "feed:post-created" || data.type === "feed:post-updated") &&
        data.post?.id === params.id
      ) {
        setPost((current) => ({
          ...data.post!,
          viewerReaction: current?.viewerReaction ?? data.post!.viewerReaction,
        }));
      }
      if (data.type === "feed:post-deleted" && data.id === params.id) {
        setPost(null);
      }
    });
  }, []);

  return {
    react,
    votePoll,
    sendComment,
    likeComment,
    quoteComment,
    sendCommentReply,
    openReplyComposer,
    canDeletePost,
    canDeleteComments,
    deletePost,
    deleteComment,
    openReport,
    closeReport,
    openSupport,
    closeSupport,
    supportPost,
    reportPost,
    sharePost,
  };
}
