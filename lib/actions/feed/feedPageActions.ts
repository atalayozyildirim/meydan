"use client";

import { useEffect } from "react";
import type { FeedPost, FeedRealtimeEvent } from "../../../app/feed/feedPageUtils";
import { graphqlRequest } from "../../client/graphqlClient";
import { subscribeFeedRealtime } from "../../feedService/feedRealtimeClient";
import { trackMarketingEvent } from "../../ga/marketingEvents";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type FeedPageActionModel = Record<string, any> & {
  setFireBurst: StateSetter<{ postId: string; amount: number } | null>;
  setPosts: StateSetter<FeedPost[]>;
  setReportedPostIds: StateSetter<Set<string>>;
};

export function createFeedPageActions(model: FeedPageActionModel) {
  const {
    DELETE_FEED_POST_MUTATION,
    REACT_TO_FEED_POST_MUTATION,
    REPORT_FEED_POST_MUTATION,
    SUPPORT_FEED_POST_MUTATION,
    VOTE_FEED_POLL_MUTATION,
    draft,
    draftRef,
    didUseInitialFeedRef,
    feedSource,
    feedSourceRef,
    hasMore,
    isLoading,
    isReporting,
    isSupporting,
    loadFeed,
    loadMoreRef,
    nextCursor,
    canInteract,
    profile,
    refreshProfile,
    reportReason,
    reportTarget,
    reportedPostIds,
    selectedImage,
    setError,
    setFireBurst,
    setFollowBusyAuthorId,
    setHasMore,
    setIsReporting,
    setIsSupporting,
    setNextCursor,
    setPollBusyKey,
    setPosts,
    setReportReason,
    setReportTarget,
    setReportedPostIds,
    setSupportAmount,
    setSupportError,
    setSupportFeedback,
    setSupportTarget,
    showSupportFeedback,
    supportAmount,
    supportPresets,
    supportTarget,
    t,
    upsertPost,
    user,
  } = model;

  async function votePoll(postId: string, optionId: string) {
    if (!canInteract) {
      setError(user ? "Bu işlem için onaylı hesap gerekli." : "Ankete oy vermek icin giris yap.");
      return;
    }
    const busyKey = `${postId}:${optionId}`;
    setPollBusyKey(busyKey);
    setError("");
    try {
      const data = await graphqlRequest<{
        voteFeedPoll: { post: FeedPost };
      }>(VOTE_FEED_POLL_MUTATION, {
        input: {
          id: postId,
          userId: user.uid,
          optionId,
        },
      });
      setPosts((current) =>
        current.map((post) =>
          post.id === data.voteFeedPoll.post.id ? data.voteFeedPoll.post : post,
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Oy kaydedilemedi.");
    } finally {
      setPollBusyKey("");
    }
  }

  async function toggleFollow(post: FeedPost) {
    if (!canInteract || !user || post.authorId === user.uid) return;
    const nextFollowing = !post.viewerFollowsAuthor;
    setFollowBusyAuthorId(post.authorId);
    setError("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/follows", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          followerId: user.uid,
          followingId: post.authorId,
          action: nextFollowing ? "follow" : "unfollow",
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        following?: boolean;
      } | null;
      if (!response.ok)
        throw new Error(payload?.error ?? "Takip islemi tamamlanamadi.");
      setPosts((current) =>
        current
          .map((item) =>
            item.authorId === post.authorId
              ? { ...item, viewerFollowsAuthor: Boolean(payload?.following) }
              : item,
          )
          .filter((item) =>
            feedSource === "following" && payload?.following === false
              ? item.authorId !== post.authorId
              : true,
          ),
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Takip islemi tamamlanamadi.",
      );
    } finally {
      setFollowBusyAuthorId("");
    }
  }

  async function sharePost(post: FeedPost) {
    const url = `${window.location.origin}/feed/${post.id}`;
    const title = `${post.authorName} - Meydan`;
    const text = post.text || "Meydan feed paylasimi";
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setError("Paylasım linki panoya kopyalandi.");
    } catch {
      await navigator.clipboard.writeText(url).catch(() => null);
      setError("Paylasım linki panoya kopyalandi.");
    }
  }

  async function reactToPost(postId: string) {
    if (!canInteract || !user || postId.startsWith("sample-")) return;

    setError("");
    try {
      const data = await graphqlRequest<{
        reactToFeedPost: {
          post: FeedPost;
        };
      }>(REACT_TO_FEED_POST_MUTATION, {
        input: {
          id: postId,
          userId: user.uid,
          reaction: "like",
        },
      });
      setPosts((current) =>
        current.map((post) =>
          post.id === data.reactToFeedPost.post.id ? data.reactToFeedPost.post : post,
        ),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reaksiyon kaydedilemedi.");
    }
  }

  function openReport(post: FeedPost) {
    if (!canInteract || !user || reportedPostIds.has(post.id)) return;
    setReportTarget(post);
    setReportReason("");
  }

  function closeReport() {
    if (isReporting) return;
    setReportTarget(null);
    setReportReason("");
  }

  async function reportPost() {
    const post = reportTarget;
    const reason = reportReason.trim();
    if (!post || reason.length < 6) return;
    if (!canInteract || !user || reportedPostIds.has(post.id)) return;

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
      setReportedPostIds((current) => new Set(current).add(post.id));
      setReportTarget(null);
      setReportReason("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Şikayet gönderilemedi.");
    } finally {
      setIsReporting(false);
    }
  }

  async function deletePost(postId: string) {
    if (!canInteract || !user || postId.startsWith("sample-")) return;

    setError("");
    try {
      await graphqlRequest(DELETE_FEED_POST_MUTATION, { id: postId, role: "" });
      setPosts((current) => current.filter((post) => post.id !== postId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Post silinemedi.");
    }
  }

  function openSupport(post: FeedPost) {
    setSupportTarget(post);
    setSupportAmount(supportPresets?.[0] ?? 10);
    setSupportError(
      !user
        ? t("fire.loginRequired")
        : post.authorId === user.uid
          ? "Kendi paylaşımına Fire gönderemezsin."
        : canInteract
          ? ""
          : "Bu işlem için onaylı hesap gerekli.",
    );
  }

  function closeSupport() {
    if (isSupporting) return;
    setSupportTarget(null);
    setSupportAmount(10);
    setSupportError("");
  }

  function showFireBurst(postId: string, amount: number) {
    setFireBurst({ postId, amount });
    window.setTimeout(() => {
      setFireBurst((current) => (current?.postId === postId ? null : current));
    }, 1400);
  }

  async function supportPost() {
    const post = supportTarget;
    if (!canInteract || !user || !profile || !post) return;
    if (post.authorId === user.uid) {
      setSupportError("Kendi paylaşımına Fire gönderemezsin.");
      return;
    }
    const sentAmount = supportAmount;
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
          senderName: profile.displayName || user.email || "Meydan üyesi",
          amount: supportAmount,
        },
      });
      setPosts((current) =>
        current.map((item) =>
          item.id === data.supportFeedPost.post.id ? data.supportFeedPost.post : item,
        ),
      );
      showFireBurst(data.supportFeedPost.post.id, sentAmount);
      await refreshProfile();
      setSupportTarget(null);
      setSupportAmount(10);
      showSupportFeedback(
        t("fire.sent", { name: post.authorName, amount: sentAmount }),
      );
      trackMarketingEvent("feed_support_sent", {
        value: sentAmount,
        currency: "Meydan",
        post_id: post.id,
      });
    } catch (caught) {
      setSupportError(
        caught instanceof Error ? caught.message : "Destek gönderilemedi.",
      );
    } finally {
      setIsSupporting(false);
    }
  }

  useEffect(() => {
    feedSourceRef.current = feedSource;
  }, [feedSource]);

  useEffect(() => {
    if (didUseInitialFeedRef?.current && feedSource === "explore" && !canInteract) {
      didUseInitialFeedRef.current = false;
      return;
    }
    setPosts([]);
    setNextCursor(null);
    setHasMore(true);
    setError("");
    setReportedPostIds(new Set());
    setReportTarget(null);
    setSupportTarget(null);
    void loadFeed(null, canInteract ? (user?.uid ?? "") : "", feedSource);
  }, [canInteract, user?.uid, feedSource]);

  useEffect(() => {
    const textarea = draftRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    textarea.style.height = `${Math.max(textarea.scrollHeight, 58)}px`;
  }, [draft]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && nextCursor && !isLoading) {
          void loadFeed(nextCursor);
        }
      },
      { rootMargin: "360px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoading, nextCursor]);

  useEffect(() => {
    return subscribeFeedRealtime((event) => {
      let data: Partial<FeedRealtimeEvent>;
      try {
        data = JSON.parse(event.data) as Partial<FeedRealtimeEvent>;
      } catch {
        return;
      }

      if (data.type === "feed:post-created" && data.post) {
        if (feedSourceRef.current === "following") return;
        setPosts((current) => upsertPost(current, data.post!));
      }

      if (data.type === "feed:post-updated" && data.post) {
        setPosts((current) => {
          const previous = current.find((post) => post.id === data.post!.id);
          if (
            previous &&
            (data.post!.supportTotal ?? 0) > (previous.supportTotal ?? 0)
          ) {
            showFireBurst(
              data.post!.id,
              (data.post!.supportTotal ?? 0) - (previous.supportTotal ?? 0),
            );
          }
          return upsertPost(current, data.post!);
        });
      }

      if (data.type === "feed:post-deleted" && data.id) {
        setPosts((current) => current.filter((post) => post.id !== data.id));
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (selectedImage) URL.revokeObjectURL(selectedImage.previewUrl);
    };
  }, [selectedImage]);

  return {
    votePoll,
    toggleFollow,
    sharePost,
    reactToPost,
    openReport,
    closeReport,
    reportPost,
    deletePost,
    openSupport,
    closeSupport,
    showFireBurst,
    supportPost,
  };
}
