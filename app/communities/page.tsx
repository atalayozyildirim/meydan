"use client";

import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import ProtectedRoute from "../../components/ProtectedRoute";
import SocialLayout from "../../components/layout/SocialLayout";
import GifPickerModal from "../../components/modal/GifPickerModal";
import { useAuth } from "../../context/AuthContext";
import { useFireSupportPresets } from "../../hooks/useFireSupportPresets";
import { uploadImageAsset } from "../../lib/client/clientUploads";
import { getSafeGifUrl } from "../../util/scripts/gifCatalog";
import {
  createCommunityPost,
  deleteCommunity as deleteCommunityById,
  deleteCommunityPost,
  fetchCommunities as fetchCommunitiesList,
  fetchCommunityFeed as fetchCommunityFeedPosts,
  joinCommunity as joinCommunityById,
  reactToCommunityPost,
  reportCommunityPost,
  supportCommunityPost,
  updateCommunityAvatar,
  voteCommunityPoll,
} from "../../util/communities/communityApi";
import {
  filterCommunities,
  getJoinedCommunities,
  getPopularCommunityRecommendations,
} from "../../util/communities/communityPresentation";
import { normalizeCommunityId } from "../../util/communities/communitySecurity";
import type { Community, FeedPost } from "../../util/communities/types";
import { CommunitiesPageContentView } from "./CommunitiesPageContentView";

function CommunitiesPageContent() {
  const { user, profile } = useAuth();
  const searchParams = useSearchParams();
  const rawParamC = searchParams.get("c");
  const paramC = normalizeCommunityId(rawParamC);

  const [mounted, setMounted] = useState(false);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [activeCommunityId, setActiveCommunityId] = useState<string>("discover");
  const [activeTab, setActiveTab] = useState<"discover" | "my">("discover");
  const [subTab, setSubTab] = useState<"timeline" | "about">("timeline");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  // Feed & Composer states
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [postText, setPostText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [gifEnabled, setGifEnabled] = useState(false);
  const [gifUrl, setGifUrl] = useState("");
  const [pollEnabled, setPollEnabled] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [pollBusyKey, setPollBusyKey] = useState("");
  const [quoteTarget, setQuoteTarget] = useState<FeedPost | null>(null);
  const [supportTarget, setSupportTarget] = useState<FeedPost | null>(null);
  const [supportAmount, setSupportAmount] = useState(10);
  const supportPresets = useFireSupportPresets();
  const [reportTarget, setReportTarget] = useState<FeedPost | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [posting, setPosting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(false);
  const [communityPhotoBusy, setCommunityPhotoBusy] = useState(false);
  const [communityDeleteBusy, setCommunityDeleteBusy] = useState(false);
  const [communityPhotoError, setCommunityPhotoError] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const communityPhotoInputRef = useRef<HTMLInputElement>(null);
  const safeGifUrl = getSafeGifUrl(gifUrl);
  const cleanPollOptions = pollOptions.map((item) => item.trim()).filter(Boolean);
  const pollReady =
    pollEnabled &&
    pollQuestion.trim().length >= 3 &&
    new Set(cleanPollOptions).size >= 2;

  // Safely mount
  useEffect(() => {
    setMounted(true);
    if (rawParamC && !paramC) {
      window.history.replaceState(null, "", "/communities");
      setActiveCommunityId("discover");
      return;
    }
    if (paramC) {
      setActiveCommunityId(paramC);
    } else {
      setActiveCommunityId("discover");
    }
  }, [paramC, rawParamC]);

  const fetchCommunities = async () => {
    try {
      const list = await fetchCommunitiesList({
        viewerId: user?.uid,
        activeCommunityId,
      });
      setCommunities(list);
    } catch (err) {
      console.error("Topluluklar yüklenirken hata:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCommunityFeed = async (id: string) => {
    const communityId = normalizeCommunityId(id);
    if (!communityId) {
      setPosts([]);
      return;
    }
    setLoadingFeed(true);
    try {
      const nextPosts = await fetchCommunityFeedPosts({
        viewerId: user?.uid,
        communityId,
      });
      setPosts(nextPosts);
    } catch (err) {
      console.error("Topluluk feedi yüklenemedi:", err);
      setPosts([]);
    } finally {
      setLoadingFeed(false);
    }
  };

  useEffect(() => {
    if (mounted) {
      fetchCommunities();
    }
  }, [user?.uid, mounted, activeCommunityId]);

  useEffect(() => {
    if (mounted && activeCommunityId !== "discover") {
      fetchCommunityFeed(activeCommunityId);
      // Reset composer
      setPostText("");
      setGifUrl("");
      setPollEnabled(false);
      setPollQuestion("");
      setPollOptions(["", ""]);
      setQuoteTarget(null);
      handleRemoveImage();
    }
  }, [activeCommunityId, user?.uid, mounted]);

  const handleSelectCommunity = (id: string) => {
    const nextId = normalizeCommunityId(id, { allowDiscover: true });
    if (!nextId) return;

    setActiveCommunityId(nextId);
    setSubTab("timeline");
    if (nextId === "discover") {
      window.history.pushState(null, "", "/communities");
    } else {
      window.history.pushState(
        null,
        "",
        `/communities?c=${encodeURIComponent(nextId)}`,
      );
    }
  };

  const handleJoin = async (communityId: string, e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;
    const safeCommunityId = normalizeCommunityId(communityId);
    if (!safeCommunityId) return;

    setJoiningId(safeCommunityId);
    try {
      const token = await user.getIdToken();
      const data = await joinCommunityById({
        uid: user.uid,
        communityId: safeCommunityId,
        token,
      });
      if (data?.ok && data.community) {
        setCommunities((prev) =>
          prev.map((c) =>
            c.id === safeCommunityId
              ? { ...c, joined: true, memberCount: data.community!.memberCount }
              : c,
          ),
        );
        handleSelectCommunity(safeCommunityId);
      }
    } catch (err) {
      console.error("Topluluğa katılırken hata oluştu:", err);
    } finally {
      setJoiningId(null);
    }
  };

  const handleImageSelect = () => {
    const file = fileInputRef.current?.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCommunityPhotoSelect = async () => {
    const file = communityPhotoInputRef.current?.files?.[0];
    const activeCommunity = communities.find((c) => c?.id === activeCommunityId);
    if (!file || !user || !activeCommunity || activeCommunity.creatorId !== user.uid) {
      return;
    }

    setCommunityPhotoBusy(true);
    setCommunityPhotoError("");
    try {
      const result = await uploadImageAsset(file, "community");
      const token = await user.getIdToken();
      const updatedCommunity = await updateCommunityAvatar({
        uid: user.uid,
        communityId: activeCommunity.id,
        avatarUrl: result.url,
        token,
      });
      setCommunities((prev) =>
        prev.map((community) =>
          community.id === updatedCommunity.id ? updatedCommunity : community,
        ),
      );
      window.dispatchEvent(new Event("meydan:communities-updated"));
    } catch (caught) {
      setCommunityPhotoError(
        caught instanceof Error ? caught.message : "Topluluk fotoğrafı güncellenemedi.",
      );
    } finally {
      setCommunityPhotoBusy(false);
      if (communityPhotoInputRef.current) communityPhotoInputRef.current.value = "";
    }
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || activeCommunityId === "discover") return;
    const safeCommunityId = normalizeCommunityId(activeCommunityId);
    if (!safeCommunityId) return;
    const pollInput = pollReady
      ? {
          question: pollQuestion.trim(),
          options: Array.from(new Set(cleanPollOptions)),
        }
      : undefined;
    if (!postText.trim() && !imageFile && !safeGifUrl && !quoteTarget && !pollInput) {
      return;
    }

    setPosting(true);
    setError("");
    let imageUrl = "";

    try {
      if (imageFile) {
        setUploadProgress(true);
        const result = await uploadImageAsset(imageFile, "feed");
        imageUrl = result.url;
        setUploadProgress(false);
      }

      const createdPost = await createCommunityPost({
        text: postText.trim(),
        authorId: user.uid,
        authorName: profile?.displayName || user.displayName || user.email || "Meydan",
        authorPhoto: profile?.photoURL || user.photoURL || undefined,
        imageUrl: imageUrl || undefined,
        gifUrl: imageUrl ? undefined : safeGifUrl || undefined,
        poll: pollInput,
        communityId: safeCommunityId,
        quotePostId: quoteTarget?.id,
      });

      if (createdPost) {
        setPosts((prev) => [createdPost, ...prev]);
        setPostText("");
        setGifUrl("");
        setGifEnabled(false);
        setPollEnabled(false);
        setPollQuestion("");
        setPollOptions(["", ""]);
        setQuoteTarget(null);
        handleRemoveImage();
      }
    } catch (err: unknown) {
      console.error("Post paylaşılırken hata oluştu:", err);
      setError(
        err instanceof Error ? err.message : "Paylaşım yapılırken bir hata oluştu.",
      );
    } finally {
      setPosting(false);
      setUploadProgress(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!user) return;
    try {
      const updatedPost = await reactToCommunityPost({
        postId,
        uid: user.uid,
        reaction: "like",
      });
      if (updatedPost) {
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, ...updatedPost } : p)),
        );
      }
    } catch (err) {
      console.error("Beğeni hatası:", err);
    }
  };

  const handleQuotePost = (post: FeedPost) => {
    if (!user) return;
    setQuoteTarget(post);
    setPostText((current) => current);
  };

  const updatePollOption = (index: number, value: string) => {
    setPollOptions((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? value : item)),
    );
  };

  const addPollOption = () => {
    setPollOptions((current) => (current.length >= 4 ? current : [...current, ""]));
  };

  const removePollOption = (index: number) => {
    setPollOptions((current) =>
      current.length <= 2
        ? current
        : current.filter((_item, itemIndex) => itemIndex !== index),
    );
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    if (!user) return;
    const busyKey = `${postId}:${optionId}`;
    setPollBusyKey(busyKey);
    try {
      const updatedPost = await voteCommunityPoll({
        postId,
        optionId,
        userId: user.uid,
      });
      if (updatedPost) {
        setPosts((prev) =>
          prev.map((post) => (post.id === updatedPost.id ? updatedPost : post)),
        );
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Anket oyu kaydedilemedi.");
    } finally {
      setPollBusyKey("");
    }
  };

  const handleSharePost = async (post: FeedPost) => {
    const url = `${window.location.origin}/feed/${post.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.authorName, text: post.text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
    } catch {
      await navigator.clipboard.writeText(url).catch(() => null);
    }
  };

  const handleSupportPost = async () => {
    if (!user || !supportTarget) return;
    if (supportTarget.authorId === user.uid) {
      setError("Kendi paylaşımına Fire gönderemezsin.");
      return;
    }
    try {
      const updatedPost = await supportCommunityPost({
        postId: supportTarget.id,
        uid: user.uid,
        senderName: profile?.displayName || user.email || "Meydan",
        amount: supportAmount,
      });
      if (updatedPost) {
        setPosts((prev) =>
          prev.map((post) => (post.id === updatedPost.id ? updatedPost : post)),
        );
      }
      setSupportTarget(null);
      setSupportAmount(10);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Fire gonderilemedi.");
    }
  };

  const handleReportPost = async () => {
    if (!user || !reportTarget || reportReason.trim().length < 6) return;
    try {
      await reportCommunityPost({
        reporterId: user.uid,
        reporterName: profile?.displayName || user.email || "Meydan",
        post: reportTarget,
        reason: reportReason,
      });
      setReportTarget(null);
      setReportReason("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Şikayet gönderilemedi.");
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm("Bu paylaşımı silmek istediğinize emin misiniz?")) return;
    try {
      const deleted = await deleteCommunityPost(postId);
      if (deleted) {
        setPosts((prev) => prev.filter((p) => p && p.id !== postId));
      }
    } catch (err) {
      console.error("Silme hatası:", err);
    }
  };

  const handleDeleteCommunity = async () => {
    const activeCommunity = communities.find((c) => c?.id === activeCommunityId);
    if (!user || !activeCommunity) return;
    if (
      !confirm("Bu topluluğu ve içindeki paylaşımları silmek istediğine emin misin?")
    ) {
      return;
    }

    setCommunityDeleteBusy(true);
    setCommunityPhotoError("");
    try {
      const token = await user.getIdToken();
      await deleteCommunityById({
        uid: user.uid,
        communityId: activeCommunity.id,
        token,
      });
      setCommunities((prev) =>
        prev.filter((community) => community.id !== activeCommunity.id),
      );
      setPosts([]);
      handleSelectCommunity("discover");
      window.dispatchEvent(new Event("meydan:communities-updated"));
    } catch (caught) {
      setCommunityPhotoError(
        caught instanceof Error ? caught.message : "Topluluk silinemedi.",
      );
    } finally {
      setCommunityDeleteBusy(false);
    }
  };

  if (!mounted) {
    return (
      <SocialLayout showRail={false}>
        <div className="feed-loading">
          <div className="spinner" />
          <p>Yükleniyor...</p>
        </div>
      </SocialLayout>
    );
  }

  const joinedCommunities = getJoinedCommunities(communities, user?.uid);
  const activeCommunity = communities.find((c) => c.id === activeCommunityId);
  const isAdminProfile = profile?.isAdmin || profile?.role === "admin";
  const canManageActiveCommunity =
    Boolean(activeCommunity && user) &&
    (activeCommunity?.creatorId === user?.uid || Boolean(isAdminProfile));

  const filteredDiscovery = filterCommunities(communities, searchQuery);
  const filteredJoined = filterCommunities(joinedCommunities, searchQuery);
  const popularRecommendations = getPopularCommunityRecommendations(
    communities,
    user?.uid,
  );

  return (
    <CommunitiesPageContentView
      model={{
        CommunitiesPage,
        activeCommunity,
        activeCommunityId,
        activeTab,
        canManageActiveCommunity,
        communities,
        communityDeleteBusy,
        communityPhotoBusy,
        communityPhotoError,
        communityPhotoInputRef,
        error,
        fetchCommunities,
        fetchCommunityFeed,
        fileInputRef,
        filteredDiscovery,
        filteredJoined,
        handleCommunityPhotoSelect,
        handleCreatePost,
        handleDeleteCommunity,
        handleDeletePost,
        handleImageSelect,
        handleJoin,
        handleLike,
        handleVotePoll,
        handleQuotePost,
        handleReportPost,
        handleRemoveImage,
        handleSelectCommunity,
        handleSharePost,
        handleSupportPost,
        imageFile,
        imagePreview,
        gifEnabled,
        safeGifUrl,
        joinedCommunities,
        joiningId,
        loading,
        loadingFeed,
        mounted,
        paramC,
        pollBusyKey,
        pollEnabled,
        pollOptions,
        pollQuestion,
        pollReady,
        popularRecommendations,
        postText,
        posting,
        posts,
        profile,
        quoteTarget,
        reportReason,
        reportTarget,
        searchParams,
        searchQuery,
        setActiveCommunityId,
        setActiveTab,
        setCommunities,
        setCommunityDeleteBusy,
        setCommunityPhotoBusy,
        setCommunityPhotoError,
        setError,
        setGifEnabled,
        setGifUrl,
        setImageFile,
        setImagePreview,
        setJoiningId,
        setLoading,
        setLoadingFeed,
        setMounted,
        setPostText,
        setPosting,
        setPollEnabled,
        setPollQuestion,
        setQuoteTarget,
        setReportReason,
        setReportTarget,
        setPosts,
        setSearchQuery,
        setSubTab,
        setSupportAmount,
        setSupportTarget,
        setUploadProgress,
        subTab,
        supportAmount,
        supportPresets,
        supportTarget,
        addPollOption,
        removePollOption,
        updatePollOption,
        uploadProgress,
        user,
        GifPickerModal,
      }}
    />
  );
}

export default function CommunitiesPage() {
  return (
    <ProtectedRoute requireAuth requireVerified>
      <Suspense
        fallback={
          <main className="social-shell">
            <div className="feed-loading">
              <div className="spinner" />
              <p>Yükleniyor...</p>
            </div>
          </main>
        }
      >
        <CommunitiesPageContent />
      </Suspense>
    </ProtectedRoute>
  );
}
