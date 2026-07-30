"use client";

import { type ChangeEvent } from "react";
import {
  getNameValidationError,
  isReservedAtaName,
  istestTwoName,
  LEGACY_STORAGE_KEY,
  localMessage,
  questions,
  STORAGE_KEY,
} from "../../util/match/matchConfig";
import type { ChatMessage, FeedPost } from "../../util/match/types";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type MatchExperienceActionModel = Record<string, any> & {
  currentQuestion: { answer: string };
  feedPosts: FeedPost[];
  messages: ChatMessage[];
  setCurrentQuestionIndex: StateSetter<number>;
  setFeedPosts: StateSetter<FeedPost[]>;
  setMessages: StateSetter<ChatMessage[]>;
};

export function createMatchExperienceActions(model: MatchExperienceActionModel) {
  const {
    ataCode,
    ataCodeRef,
    audioRef,
    authUser,
    chatStarted,
    connection,
    currentQuestion,
    currentQuestionIndex,
    draft,
    feedDraft,
    geo,
    isReporting,
    istestTwo,
    matchCity,
    matchRequestIdRef,
    matchStartedAtRef,
    matchState,
    maxDistanceKm,
    name,
    nameRef,
    partner,
    profilePic,
    profilePicRef,
    reportReason,
    router,
    selectedAnswer,
    setAuthError,
    setAuthUser,
    setChatStarted,
    setChoice,
    setCurrentQuestionIndex,
    setDraft,
    setFeedDraft,
    setFeedError,
    setFeedPosts,
    setIsFeedLoading,
    setIsPosting,
    setIsReportOpen,
    setIsReporting,
    setIsSigningIn,
    setIsValidating,
    setMatchState,
    setMessages,
    setMongoConfigured,
    setMusicBlocked,
    setMusicEnabled,
    setName,
    setNameError,
    setPartner,
    setPartnerTyping,
    setPreviewPhoto,
    setProfilePic,
    setReportReason,
    setSelectedAnswer,
    setStatusText,
    setStep,
    socketRef,
    strictCity,
    testTwoSpecialPlayedRef,
    validationRequestIdRef,
    verifiedProfile,
    verifiedUser,
  } = model;

  function sendSocket(payload: unknown) {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setStatusText("Baglanti yok. Sayfayi yenileyip tekrar dene.");
      return false;
    }

    socket.send(JSON.stringify(payload));
    return true;
  }

  function startIntroMusic() {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = 0.42;
    audio.muted = false;
    audio
      .play()
      .then(() => {
        setMusicEnabled(true);
        setMusicBlocked(false);
      })
      .catch(() => setMusicBlocked(true));
  }

  function toggleIntroMusic() {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      startIntroMusic();
      return;
    }

    audio.pause();
    audio.muted = true;
    setMusicEnabled(false);
  }

  function handleProfilePicChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNameError("Profil resmi için görsel dosyası seç.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const image = new Image();
        image.onload = () => {
          setProfilePic(reader.result as string);
          setNameError("");
        };
        image.onerror = () => {
          setProfilePic("");
          setNameError("Bu görsel tarayıcıda açılamadı. JPG, PNG veya WebP dene.");
          event.target.value = "";
        };
        image.src = reader.result;
      }
    };
    reader.onerror = () => {
      setNameError("Profil resmi okunamadı.");
      event.target.value = "";
    };
    reader.readAsDataURL(file);
  }

  function removeProfilePic() {
    setProfilePic("");
  }

  function showPhotoPreview(photo: string) {
    setPreviewPhoto(photo);
  }

  function closePhotoPreview() {
    setPreviewPhoto("");
  }

  function handleNameSubmit() {
    startIntroMusic();

    if (!name.trim()) {
      setNameError("Önce ismini yazalim.");
      return;
    }

    const validationError = getNameValidationError(name);
    if (validationError) {
      setNameError(validationError);
      return;
    }

    if (isReservedAtaName(name)) {
      if (!ataCode.trim()) {
        setNameError("Ata kodu gerekli.");
        return;
      }

      if (connection !== "connected") {
        setNameError("Baglanti kurulamadı. Sayfayi yenileyip tekrar deneyin.");
        return;
      }

      setNameError("");
      setCurrentQuestionIndex(0);
      setSelectedAnswer("");
      setMessages([]);
      setPartner(null);
      setMatchState("idle");
      setStatusText("");
      const requestId = validationRequestIdRef.current + 1;
      validationRequestIdRef.current = requestId;
      setIsValidating(true);
      if (
        !sendSocket({
          type: "validate",
          name,
          accessCode: ataCode,
          requestId,
        })
      ) {
        setIsValidating(false);
      }
      return;
    }

    if (connection !== "connected") {
      setNameError("Baglanti kurulamadı. Sayfayi yenileyip tekrar deneyin.");
      return;
    }

    setNameError("");
    setCurrentQuestionIndex(0);
    setSelectedAnswer("");
    setMessages([]);
    setPartner(null);
    setMatchState("idle");
    setStatusText("");
    const requestId = validationRequestIdRef.current + 1;
    validationRequestIdRef.current = requestId;
    setIsValidating(true);
    if (
      !sendSocket({
        type: "validate",
        name,
        requestId,
      })
    ) {
      setIsValidating(false);
    }
  }

  function handleQuizSubmit() {
    if (!selectedAnswer) return;

    if (selectedAnswer !== currentQuestion.answer) {
      setName("");
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      setCurrentQuestionIndex(0);
      setSelectedAnswer("");
      setMessages([]);
      setPartner(null);
      setMatchState("idle");
      setStep("blocked");
      setNameError("Yanlis cevap verdin. Sistemden cikarildin.");
      return;
    }

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((current) => current + 1);
      setSelectedAnswer("");
      return;
    }

    void startMatching();
  }

  function openMatchGate() {
    if (!authUser) {
      router.push("/login");
      return;
    }

    if (!name.trim()) {
      setName(authUser.displayName || authUser.email?.split("@")[0] || "Meydan");
      return;
    }

    handleNameSubmit();
  }

  async function startMatching() {
    if (!verifiedUser) {
      router.push("/login?next=/match");
      return;
    }
    const authToken = await verifiedUser.getIdToken().catch(() => "");
    if (!authToken) {
      setStatusText("Match icin giris oturumu yenilenmeli.");
      return;
    }

    const currentName =
      nameRef.current ||
      verifiedProfile?.displayName ||
      verifiedUser?.displayName ||
      verifiedUser?.email?.split("@")[0] ||
      "Meydan";
    const currentAtaCode = ataCodeRef.current;
    const currentProfilePic = profilePicRef.current;
    const currentIsAta = isReservedAtaName(currentName);
    const currentIstestTwo = istestTwoName(currentName);

    matchStartedAtRef.current = Date.now();
    matchRequestIdRef.current += 1;
    if (
      !sendSocket({
        type: "join",
        name: currentName,
        accessCode: currentIsAta ? currentAtaCode : undefined,
        profilePic: currentProfilePic || undefined,
        userId: verifiedUser.uid,
        authToken,
        matchPrefs: {
          city: matchCity,
          lat: geo.lat,
          lng: geo.lng,
          maxDistanceKm,
          strictCity,
        },
      })
    ) {
      return;
    }
    setStep("match");
    setMatchState("waiting");
    testTwoSpecialPlayedRef.current = false;
    setChatStarted(false);
    setChoice("");
    setPartnerTyping(false);
    setMessages([localMessage("Kalbin icin sessizce bakiyoruz.")]);
    setStatusText(
      currentIstestTwo
        ? "Sana ayrilan eslesme hazirlaniyor."
        : currentIsAta
          ? "testTwo bekleniyor."
          : "Gercek bir kullanici bekleniyor.",
    );
  }

  function findNewMatch() {
    matchStartedAtRef.current = Date.now();
    matchRequestIdRef.current += 1;
    if (!sendSocket({ type: "rematch" })) return;
    setPartner(null);
    setMatchState("waiting");
    testTwoSpecialPlayedRef.current = false;
    setChatStarted(false);
    setChoice("");
    setPartnerTyping(false);
    setDraft("");
    setMessages([localMessage("Yeni bir eslesme araniyor.")]);
    setStatusText(
      istestTwo
        ? "Kalbin ayni yere mi donecek, birazdan gorecegiz."
        : "Yeni bir gercek kullanici bekleniyor.",
    );
  }

  function handleSendMessage() {
    const text = draft.trim();
    if (!text || matchState !== "matched" || !chatStarted) return;

    if (sendSocket({ type: "chat", text })) {
      sendSocket({ type: "typing", active: false });
      setDraft("");
    }
  }

  function openMatchReport() {
    if (!verifiedUser) {
      setStatusText("Sikayet etmek icin giris yapmalisin.");
      return;
    }
    if (!partner) {
      setStatusText("Sikayet icin once bir eslesme gerekli.");
      return;
    }
    if (!partner.userId) {
      setStatusText("Bu eslesmede sikayet edilecek bagli kullanici hesabi yok.");
      return;
    }
    setReportReason("");
    setIsReportOpen(true);
  }

  function closeMatchReport() {
    if (isReporting) return;
    setIsReportOpen(false);
    setReportReason("");
  }

  async function reportMatchPartner() {
    const reason = reportReason.trim();
    if (!verifiedUser || !partner || reason.length < 6) return;

    setIsReporting(true);
    setStatusText("Sikayet admin paneline gonderiliyor.");
    try {
      const token = await verifiedUser.getIdToken().catch(() => "");
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          type: "match",
          reporterId: verifiedUser.uid,
          reporterName:
            verifiedProfile?.displayName ||
            verifiedUser.displayName ||
            verifiedUser.email ||
            name,
          reportedUserId: partner.userId,
          reportedName: partner.name,
          targetId: partner.userId || partner.name,
          targetText: `Match sikayeti: ${partner.name}`,
          reason,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "Sikayet gonderilemedi.");
      setIsReportOpen(false);
      setReportReason("");
      setStatusText("Sikayet admin paneline gonderildi.");
    } catch (error) {
      setStatusText(error instanceof Error ? error.message : "Sikayet gonderilemedi.");
    } finally {
      setIsReporting(false);
    }
  }

  function handleDraftChange(value: string) {
    setDraft(value);
    if (matchState === "matched" && chatStarted) {
      sendSocket({ type: "typing", active: value.trim().length > 0 });
    }
  }

  function formatMessageTime(value: string) {
    return new Intl.DateTimeFormat("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  }

  async function signIn(provider: "google" | "apple") {
    setAuthError("");
    setIsSigningIn(true);
    try {
      throw new Error(
        `${provider === "google" ? "Google" : "Apple"} girişi yerel auth geçişinde devre dışı.`,
      );
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "Giris basarisiz oldu. Tekrar deneyin.",
      );
    } finally {
      setIsSigningIn(false);
    }
  }

  async function handleSignOut() {
    setAuthUser(null);
    setStep("auth");
  }

  async function loadFeed() {
    setIsFeedLoading(true);
    setFeedError("");
    try {
      const response = await fetch("/api/feed", { cache: "no-store" });
      const data = (await response.json()) as {
        configured?: boolean;
        posts?: FeedPost[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "Feed yuklenemedi.");
      setMongoConfigured(data.configured !== false);
      setFeedPosts(data.posts ?? []);
    } catch (error) {
      setFeedError(error instanceof Error ? error.message : "Feed yuklenemedi.");
    } finally {
      setIsFeedLoading(false);
    }
  }

  async function publishPost() {
    const text = feedDraft.trim();
    if (!text || !authUser) return;

    setIsPosting(true);
    setFeedError("");
    try {
      const token = await authUser.getIdToken().catch(() => "");
      const response = await fetch("/api/feed", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          text,
          authorId: authUser.uid,
          authorName: name || authUser.displayName || "Meydan",
          authorPhoto: profilePic || authUser.photoURL,
        }),
      });
      const data = (await response.json()) as {
        configured?: boolean;
        post?: FeedPost;
        error?: string;
      };
      if (!response.ok || !data.post) {
        throw new Error(data.error ?? "Paylasim yapilamadi.");
      }
      setMongoConfigured(data.configured !== false);
      setFeedPosts((current) => [data.post!, ...current]);
      setFeedDraft("");
    } catch (error) {
      setFeedError(error instanceof Error ? error.message : "Paylasim yapilamadi.");
    } finally {
      setIsPosting(false);
    }
  }

  return {
    sendSocket,
    startIntroMusic,
    toggleIntroMusic,
    handleProfilePicChange,
    removeProfilePic,
    showPhotoPreview,
    closePhotoPreview,
    handleNameSubmit,
    handleQuizSubmit,
    openMatchGate,
    startMatching,
    findNewMatch,
    handleSendMessage,
    openMatchReport,
    closeMatchReport,
    reportMatchPartner,
    handleDraftChange,
    formatMessageTime,
    signIn,
    handleSignOut,
    loadFeed,
    publishPost,
  };
}
