"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { useI18n } from "../../../context/I18nContext";
import { useTimedFeedback } from "../../../hooks/useTimedFeedback";
import { useFireSupportPresets } from "../../../hooks/useFireSupportPresets";
import { createFeedDetailActions } from "../../../lib/actions/feed/feedDetailActions";
import { graphqlRequest } from "../../../lib/client/graphqlClient";
import { isProfileApproved } from "../../../lib/security/verification";
import { getSafeGifUrl } from "../../../util/scripts/gifCatalog";
import { FeedDetailPageView } from "./FeedDetailPageView";

import {
  ADD_FEED_COMMENT_MUTATION,
  ADD_FEED_COMMENT_REPLY_MUTATION,
  DELETE_FEED_COMMENT_MUTATION,
  DELETE_FEED_POST_MUTATION,
  FEED_POST_DETAIL_FIELDS,
  FEED_POST_QUERY,
  LIKE_FEED_COMMENT_MUTATION,
  REACT_TO_FEED_POST_MUTATION,
  REPORT_FEED_POST_MUTATION,
  SUPPORT_FEED_POST_MUTATION,
  VOTE_FEED_POLL_MUTATION,
  formatTime,
  type FeedPost,
} from "../../../util/feed/feedDetailUtils";

export default function FeedDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, profile, refreshProfile } = useAuth();
  const { t } = useI18n();
  const [post, setPost] = useState<FeedPost | null>(null);
  const [comment, setComment] = useState("");
  const [commentQuoteTarget, setCommentQuoteTarget] = useState<{
    authorName: string;
    text: string;
    sourceId?: string;
  } | null>(null);
  const [commentGifOpen, setCommentGifOpen] = useState(false);
  const [commentGifUrl, setCommentGifUrl] = useState("");
  const [isCommenting, setIsCommenting] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyGifOpen, setReplyGifOpen] = useState(false);
  const [replyGifUrl, setReplyGifUrl] = useState("");
  const [replySendingId, setReplySendingId] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [isReporting, setIsReporting] = useState(false);
  const [hasReported, setHasReported] = useState(false);
  const [supportAmount, setSupportAmount] = useState(10);
  const supportPresets = useFireSupportPresets();
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [isSupporting, setIsSupporting] = useState(false);
  const [supportError, setSupportError] = useState("");
  const {
    feedback: supportFeedback,
    setFeedback: setSupportFeedback,
    showFeedback: showSupportFeedback,
  } = useTimedFeedback();
  const [pollBusyKey, setPollBusyKey] = useState("");
  const currentPhoto = profile?.photoURL || user?.photoURL || "";
  const safeCommentGifUrl = getSafeGifUrl(commentGifUrl);
  const safeReplyGifUrl = getSafeGifUrl(replyGifUrl);
  const canModerate = Boolean(
      profile?.isAdmin ||
      profile?.role === "admin" ||
      profile?.role === "moderator",
  );
  const canInteract = Boolean(user && profile && isProfileApproved(profile));

  async function loadFeed() {
    const data = await graphqlRequest<{ feedPost?: FeedPost | null }>(FEED_POST_QUERY, {
      id: params.id,
      viewerId: canInteract ? (user?.uid ?? null) : null,
    });
    setPost(data.feedPost ?? null);
  }

  const {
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
  } = createFeedDetailActions({
    ADD_FEED_COMMENT_MUTATION,
    ADD_FEED_COMMENT_REPLY_MUTATION,
    DELETE_FEED_COMMENT_MUTATION,
    DELETE_FEED_POST_MUTATION,
    FEED_POST_DETAIL_FIELDS,
    FEED_POST_QUERY,
    LIKE_FEED_COMMENT_MUTATION,
    REACT_TO_FEED_POST_MUTATION,
    REPORT_FEED_POST_MUTATION,
    SUPPORT_FEED_POST_MUTATION,
    VOTE_FEED_POLL_MUTATION,
    canModerate,
    comment,
    commentQuoteTarget,
    commentGifOpen,
    commentGifUrl,
    currentPhoto,
    error,
    formatTime,
    hasReported,
    isCommenting,
    isLoading,
    isReportOpen,
    isReporting,
    isSupportOpen,
    isSupporting,
    loadFeed,
    params,
    pollBusyKey,
    post,
    profile,
    refreshProfile,
    replyGifOpen,
    replyGifUrl,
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
    supportError,
    supportFeedback,
    t,
    user,
  });

  return (
    <FeedDetailPageView
      model={{
        ADD_FEED_COMMENT_MUTATION,
        ADD_FEED_COMMENT_REPLY_MUTATION,
        DELETE_FEED_COMMENT_MUTATION,
        DELETE_FEED_POST_MUTATION,
        FEED_POST_DETAIL_FIELDS,
        FEED_POST_QUERY,
        LIKE_FEED_COMMENT_MUTATION,
        REACT_TO_FEED_POST_MUTATION,
        REPORT_FEED_POST_MUTATION,
        SUPPORT_FEED_POST_MUTATION,
        VOTE_FEED_POLL_MUTATION,
        canDeleteComments,
        canDeletePost,
        canModerate,
        closeReport,
        closeSupport,
        comment,
        commentQuoteTarget,
        commentGifOpen,
        commentGifUrl,
        currentPhoto,
        deleteComment,
        deletePost,
        error,
        formatTime,
        hasReported,
        isCommenting,
        isLoading,
        isReportOpen,
        isReporting,
        isSupportOpen,
        isSupporting,
        likeComment,
        loadFeed,
        openReplyComposer,
        openReport,
        openSupport,
        params,
        pollBusyKey,
        post,
        profile,
        react,
        refreshProfile,
        replyGifOpen,
        replyGifUrl,
        replySendingId,
        replyTargetId,
        replyText,
        reportPost,
        reportReason,
        safeCommentGifUrl,
        safeReplyGifUrl,
        sendComment,
        sendCommentReply,
        quoteComment,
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
        sharePost,
        showSupportFeedback,
        supportAmount,
        supportError,
        supportFeedback,
        supportPresets,
        supportPost,
        t,
        user,
        votePoll,
      }}
    />
  );
}
