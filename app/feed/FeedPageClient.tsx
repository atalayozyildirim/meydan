"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { useTimedFeedback } from "../../hooks/useTimedFeedback";
import { useFireSupportPresets } from "../../hooks/useFireSupportPresets";
import { createFeedPageActions } from "../../lib/actions/feed/feedPageActions";
import { uploadImageAsset } from "../../lib/client/clientUploads";
import { graphqlRequest } from "../../lib/client/graphqlClient";
import { getSafeGifUrl } from "../../util/scripts/gifCatalog";
import { trackMarketingEvent } from "../../lib/ga/marketingEvents";
import { getSpotifyPlaylist } from "../../lib/platformApis/spotify";
import { isProfileApproved } from "../../lib/security/verification";
import { FeedPageView } from "./FeedPageView";

import {
  CREATE_FEED_POST_MUTATION,
  DELETE_FEED_POST_MUTATION,
  FEED_POSTS_QUERY,
  FEED_POST_FIELDS,
  REACT_TO_FEED_POST_MUTATION,
  REPORT_FEED_POST_MUTATION,
  SUPPORT_FEED_POST_MUTATION,
  VOTE_FEED_POLL_MUTATION,
  formatTime,
  shouldShowAd,
  uniquePosts,
  upsertPost,
  type FeedPost,
} from "./feedPageUtils";

export default function FeedPageClient({
  initialFeed,
}: {
  initialFeed?: {
    configured: boolean;
    posts: FeedPost[];
    nextCursor?: string | null;
    source: "explore" | "following";
  };
}) {
  const { user, profile, refreshProfile } = useAuth();
  const { t } = useI18n();
  const [posts, setPosts] = useState<FeedPost[]>(initialFeed?.posts ?? []);
  const [draft, setDraft] = useState("");
  const [feedSource, setFeedSource] = useState<"following" | "explore">("explore");
  const [pollEnabled, setPollEnabled] = useState(false);
  const [gifEnabled, setGifEnabled] = useState(false);
  const [gifUrl, setGifUrl] = useState("");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [selectedImage, setSelectedImage] = useState<{
    file: File;
    previewUrl: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initialFeed?.nextCursor ?? null,
  );
  const [hasMore, setHasMore] = useState(Boolean(initialFeed?.nextCursor));
  const [reportedPostIds, setReportedPostIds] = useState<Set<string>>(new Set());
  const [reportTarget, setReportTarget] = useState<FeedPost | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [isReporting, setIsReporting] = useState(false);
  const [supportTarget, setSupportTarget] = useState<FeedPost | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<FeedPost | null>(null);
  const [supportAmount, setSupportAmount] = useState(10);
  const supportPresets = useFireSupportPresets();
  const [isSupporting, setIsSupporting] = useState(false);
  const [supportError, setSupportError] = useState("");
  const {
    feedback: supportFeedback,
    setFeedback: setSupportFeedback,
    showFeedback: showSupportFeedback,
  } = useTimedFeedback();
  const [fireBurst, setFireBurst] = useState<{
    postId: string;
    amount: number;
  } | null>(null);
  const [pollBusyKey, setPollBusyKey] = useState("");
  const [followBusyAuthorId, setFollowBusyAuthorId] = useState("");
  const [feedLoveNote, setFeedLoveNote] = useState(
    "Bakması ne zormuş ah o güzel yüzüne",
  );
  const [mongoConfigured, setMongoConfigured] = useState(
    initialFeed?.configured !== false,
  );
  const didUseInitialFeedRef = useRef(
    Boolean(initialFeed?.posts?.length && initialFeed.source === feedSource),
  );
  const draftRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const feedRequestIdRef = useRef(0);
  const feedSourceRef = useRef(feedSource);
  const currentPhoto = profile?.photoURL || user?.photoURL || "";
  const isAdminProfile = profile?.isAdmin || profile?.role === "admin";
  const canModerate = isAdminProfile || profile?.role === "moderator";
  const canInteract = Boolean(user && profile && isProfileApproved(profile));
  const canPost = canInteract;
  const cleanPollOptions = pollOptions.map((item) => item.trim()).filter(Boolean);
  const pollReady =
    pollEnabled &&
    pollQuestion.trim().length >= 3 &&
    new Set(cleanPollOptions).size >= 2;
  const safeGifUrl = getSafeGifUrl(gifUrl);

  useEffect(() => {
    const rawQuote = window.sessionStorage.getItem("meydan:quote-post");
    if (!rawQuote) return;
    window.sessionStorage.removeItem("meydan:quote-post");
    try {
      const quotedPost = JSON.parse(rawQuote) as FeedPost;
      if (quotedPost?.id) {
        setQuoteTarget(quotedPost);
        window.requestAnimationFrame(() => draftRef.current?.focus());
      }
    } catch {
      // Kirli session verisini sessizce yok say.
    }
  }, []);

  async function loadAppConfig() {
    try {
      const response = await fetch("/api/app-config", { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as {
        feedLoveNote?: string;
      } | null;
      if (response.ok && data?.feedLoveNote) {
        setFeedLoveNote(data.feedLoveNote);
      }
    } catch {
      // Varsayılan mesajla devam eder.
    }
  }

  async function loadFeedFromRest(
    cursor?: string | null,
    viewerId = "",
    source: "following" | "explore" = feedSource,
  ) {
    const params = new URLSearchParams({
      viewerId,
      limit: "20",
      source,
    });
    if (cursor) params.set("cursor", cursor);

    const token = viewerId ? await user?.getIdToken().catch(() => "") : "";
    const response = await fetch(`/api/feed?${params.toString()}`, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    const data = (await response.json().catch(() => null)) as {
      configured?: boolean;
      posts?: FeedPost[];
      nextCursor?: string | null;
      error?: string;
    } | null;
    if (!response.ok) throw new Error(data?.error ?? "Feed yuklenemedi.");

    return {
      configured: data?.configured !== false,
      posts: data?.posts ?? [],
      nextCursor: data?.nextCursor ?? null,
    };
  }

  function applyFeedPage({
    cursor,
    configured,
    posts: nextPosts,
    nextCursor: nextPageCursor,
  }: {
    cursor?: string | null;
    configured: boolean;
    posts: FeedPost[];
    nextCursor?: string | null;
  }) {
    setMongoConfigured(configured);
    setNextCursor(nextPageCursor ?? null);
    setHasMore(Boolean(nextPageCursor));
    setPosts((current) => {
      const incoming = nextPosts;
      return cursor ? uniquePosts([...current, ...incoming]) : uniquePosts(incoming);
    });
  }

  async function loadFeed(
    cursor?: string | null,
    viewerId = canInteract ? (user?.uid ?? "") : "",
    source: "following" | "explore" = feedSource,
  ) {
    if (isLoading) return;
    const requestId = ++feedRequestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await graphqlRequest<{
        feedPosts: {
          configured: boolean;
          posts: FeedPost[];
          nextCursor?: string | null;
        };
      }>(FEED_POSTS_QUERY, {
        viewerId: viewerId || null,
        cursor: cursor ?? null,
        limit: 20,
        source,
      });
      if (requestId !== feedRequestIdRef.current) return;
      applyFeedPage({
        cursor,
        configured: data.feedPosts.configured !== false,
        posts: data.feedPosts.posts,
        nextCursor: data.feedPosts.nextCursor,
      });
    } catch (caught) {
      try {
        const restData = await loadFeedFromRest(cursor, viewerId, source);
        if (requestId !== feedRequestIdRef.current) return;
        applyFeedPage({ cursor, ...restData });
      } catch {
        if (requestId !== feedRequestIdRef.current) return;
        if (!cursor) setPosts([]);
        setError(caught instanceof Error ? caught.message : "Feed yuklenemedi.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function publishPost() {
    if (isPosting) return;
    const text = draft.trim();
    const playlist = getSpotifyPlaylist(text);
    const pollInput = pollReady
      ? {
          question: pollQuestion.trim(),
          options: Array.from(new Set(cleanPollOptions)),
        }
      : undefined;
    if (
      (!text &&
        !playlist &&
        !selectedImage &&
        !pollInput &&
        !safeGifUrl &&
        !quoteTarget) ||
      !user
    )
      return;

    setIsPosting(true);
    setError("");
    try {
      let imageUrl = "";
      if (selectedImage) {
        const uploadData = await uploadImageAsset(selectedImage.file, "feed");
        imageUrl = uploadData.url;
      }

      const data = await graphqlRequest<{
        createFeedPost: {
          configured: boolean;
          post: FeedPost;
        };
      }>(CREATE_FEED_POST_MUTATION, {
        input: {
          text,
          spotifyUrl: playlist?.url ?? "",
          authorId: user.uid,
          authorName: profile?.displayName || user.email || "Meydan",
          authorPhoto: currentPhoto,
          authorBadge: profile?.badge,
          authorBadges: profile?.badges ?? (profile?.badge ? [profile.badge] : []),
          authorRole: profile?.role,
          authorIsAdmin: Boolean(isAdminProfile),
          imageUrl,
          gifUrl: imageUrl ? "" : safeGifUrl,
          poll: pollInput,
          quotePostId: quoteTarget?.id ?? "",
        },
      });
      setMongoConfigured(data.createFeedPost.configured !== false);
      setPosts((current) => upsertPost(current, data.createFeedPost.post));
      void user.getIdToken().then((token) =>
        fetch("/api/profiles", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            uid: user.uid,
            displayName: profile?.displayName || user.email || "Meydan",
            photoURL: currentPhoto,
            about: profile?.about ?? "",
          }),
        }),
      );
      setDraft("");
      setPollEnabled(false);
      setGifEnabled(false);
      setGifUrl("");
      setPollQuestion("");
      setPollOptions(["", ""]);
      setQuoteTarget(null);
      clearSelectedImage();
      trackMarketingEvent("feed_post_created", {
        has_image: Boolean(imageUrl),
        has_gif: Boolean(safeGifUrl),
        has_poll: Boolean(pollInput),
        has_spotify: Boolean(playlist),
        has_quote: Boolean(quoteTarget),
      });
      if (draftRef.current) draftRef.current.style.height = "58px";
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Paylaşım yapilamadi.");
    } finally {
      setIsPosting(false);
    }
  }

  function clearSelectedImage() {
    setSelectedImage((current) => {
      if (current) URL.revokeObjectURL(current.previewUrl);
      return null;
    });
    if (imageInputRef.current) imageInputRef.current.value = "";
  }

  function selectImage(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Sadece gorsel dosyasi secilebilir.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("Gorsel en fazla 4 MB olabilir.");
      return;
    }
    setError("");
    setSelectedImage((current) => {
      if (current) URL.revokeObjectURL(current.previewUrl);
      return {
        file,
        previewUrl: URL.createObjectURL(file),
      };
    });
  }

  function updatePollOption(index: number, value: string) {
    setPollOptions((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? value : item)),
    );
  }

  function addPollOption() {
    setPollOptions((current) => (current.length >= 4 ? current : [...current, ""]));
  }

  function removePollOption(index: number) {
    setPollOptions((current) =>
      current.length <= 2
        ? current
        : current.filter((_item, itemIndex) => itemIndex !== index),
    );
  }

  function changeFeedSource(source: "following" | "explore") {
    if (source === feedSource) return;
    setFeedSource(source);
    setPosts([]);
    setNextCursor(null);
    setHasMore(true);
    setError("");
  }

  function quotePost(post: FeedPost) {
    if (!canInteract || !user || post.id.startsWith("sample-")) {
      setError(
        user ? "Bu işlem için onaylı hesap gerekli." : "Alıntılamak icin giris yap.",
      );
      return;
    }
    setQuoteTarget(post);
    window.requestAnimationFrame(() => draftRef.current?.focus());
  }

  const {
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
  } = createFeedPageActions({
    CREATE_FEED_POST_MUTATION,
    DELETE_FEED_POST_MUTATION,
    FEED_POSTS_QUERY,
    FEED_POST_FIELDS,
    REACT_TO_FEED_POST_MUTATION,
    REPORT_FEED_POST_MUTATION,
    SUPPORT_FEED_POST_MUTATION,
    VOTE_FEED_POLL_MUTATION,
    addPollOption,
    applyFeedPage,
    canModerate,
    canInteract,
    canPost,
    changeFeedSource,
    cleanPollOptions,
    clearSelectedImage,
    currentPhoto,
    draft,
    draftRef,
    didUseInitialFeedRef,
    error,
    feedRequestIdRef,
    feedSource,
    feedSourceRef,
    fireBurst,
    feedLoveNote,
    followBusyAuthorId,
    formatTime,
    gifEnabled,
    gifUrl,
    hasMore,
    imageInputRef,
    isLoading,
    isPosting,
    isReporting,
    isSupporting,
    loadFeed,
    loadFeedFromRest,
    loadMoreRef,
    mongoConfigured,
    nextCursor,
    pollBusyKey,
    pollEnabled,
    pollOptions,
    pollQuestion,
    pollReady,
    posts,
    profile,
    publishPost,
    refreshProfile,
    removePollOption,
    reportReason,
    reportTarget,
    quoteTarget,
    reportedPostIds,
    safeGifUrl,
    selectImage,
    selectedImage,
    setDraft,
    setError,
    setFeedSource,
    setFireBurst,
    setFollowBusyAuthorId,
    setGifEnabled,
    setGifUrl,
    setHasMore,
    setIsLoading,
    setIsPosting,
    setIsReporting,
    setIsSupporting,
    setMongoConfigured,
    setNextCursor,
    setPollBusyKey,
    setPollEnabled,
    setPollOptions,
    setPollQuestion,
    setPosts,
    setQuoteTarget,
    setReportReason,
    setReportTarget,
    setReportedPostIds,
    setSelectedImage,
    setSupportAmount,
    setSupportError,
    setSupportFeedback,
    setSupportTarget,
    shouldShowAd,
    showSupportFeedback,
    supportAmount,
    supportError,
    supportFeedback,
    supportTarget,
    t,
    uniquePosts,
    updatePollOption,
    upsertPost,
    user,
  });

  useEffect(() => {
    void loadAppConfig();
  }, []);

  useEffect(() => {
    if (!user) return;
    setPosts((current) =>
      current.map((post) =>
        post.authorId === user.uid
          ? {
              ...post,
              authorName: profile?.displayName || post.authorName,
              authorPhoto: currentPhoto || undefined,
              authorBadge: profile?.badge,
              authorBadges: profile?.badges ?? (profile?.badge ? [profile.badge] : []),
              authorRole: profile?.role,
              authorIsAdmin: Boolean(isAdminProfile),
            }
          : post,
      ),
    );
  }, [
    currentPhoto,
    profile?.badge,
    profile?.badges,
    profile?.displayName,
    profile?.isAdmin,
    profile?.role,
    user,
  ]);

  return (
    <FeedPageView
      model={{
        CREATE_FEED_POST_MUTATION,
        DELETE_FEED_POST_MUTATION,
        FEED_POSTS_QUERY,
        FEED_POST_FIELDS,
        REACT_TO_FEED_POST_MUTATION,
        REPORT_FEED_POST_MUTATION,
        SUPPORT_FEED_POST_MUTATION,
        VOTE_FEED_POLL_MUTATION,
        addPollOption,
        applyFeedPage,
        canModerate,
        canInteract,
        canPost,
        changeFeedSource,
        cleanPollOptions,
        clearSelectedImage,
        closeReport,
        closeSupport,
        currentPhoto,
        deletePost,
        draft,
        draftRef,
        didUseInitialFeedRef,
        error,
        feedRequestIdRef,
        feedSource,
        feedSourceRef,
        feedLoveNote,
        fireBurst,
        followBusyAuthorId,
        formatTime,
        gifEnabled,
        gifUrl,
        hasMore,
        imageInputRef,
        isLoading,
        isPosting,
        isReporting,
        isSupporting,
        loadFeed,
        loadFeedFromRest,
        loadMoreRef,
        mongoConfigured,
        nextCursor,
        openReport,
        openSupport,
        pollBusyKey,
        pollEnabled,
        pollOptions,
        pollQuestion,
        pollReady,
        posts,
        profile,
        publishPost,
        quotePost,
        quoteTarget,
        reactToPost,
        refreshProfile,
        removePollOption,
        reportPost,
        reportReason,
        reportTarget,
        reportedPostIds,
        safeGifUrl,
        selectImage,
        selectedImage,
        setDraft,
        setError,
        setFeedSource,
        setFireBurst,
        setFollowBusyAuthorId,
        setGifEnabled,
        setGifUrl,
        setHasMore,
        setIsLoading,
        setIsPosting,
        setIsReporting,
        setIsSupporting,
        setMongoConfigured,
        setNextCursor,
        setPollBusyKey,
        setPollEnabled,
        setPollOptions,
        setPollQuestion,
        setPosts,
        setQuoteTarget,
        setReportReason,
        setReportTarget,
        setReportedPostIds,
        setSelectedImage,
        setSupportAmount,
        setSupportError,
        setSupportFeedback,
        setSupportTarget,
        sharePost,
        shouldShowAd,
        showFireBurst,
        showSupportFeedback,
        supportAmount,
        supportError,
        supportFeedback,
        supportPresets,
        supportPost,
        supportTarget,
        t,
        toggleFollow,
        uniquePosts,
        updatePollOption,
        upsertPost,
        user,
        votePoll,
      }}
    />
  );
}
