"use client";

import { LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { getMatchSocketUrl } from "../../lib/match/matchSocketClient";
import {
  isReservedAtaName,
  istestTwoName,
  LEGACY_STORAGE_KEY,
  localMessage,
  MAINTENANCE_MODE,
  MIN_MATCH_LOADING_MS,
  questions,
  STORAGE_KEY,
} from "../../util/match/matchConfig";
import type { LocalAuthUser } from "../../lib/auth/localAuthClient";
import type {
  ChatMessage,
  ConnectionState,
  FeedPost,
  MatchState,
  OnlineUser,
  Partner,
  ServerMessage,
  Step,
  StoredSession,
} from "../../util/match/types";
import { MatchExperienceView } from "./MatchExperienceView";
import { createMatchExperienceActions } from "./matchExperienceActions";

export default function Home() {
  const router = useRouter();
  const {
    user: verifiedUser,
    profile: verifiedProfile,
    refreshProfile,
  } = useAuth();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const testTwoAudioRef = useRef<HTMLAudioElement | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);
  const verifiedUserRef = useRef<LocalAuthUser | null>(verifiedUser);
  const nameRef = useRef("");
  const ataCodeRef = useRef("");
  const profilePicRef = useRef("");
  const validationRequestIdRef = useRef(0);
  const matchStartedAtRef = useRef(0);
  const matchRequestIdRef = useRef(0);
  const matchedDelayTimeoutRef = useRef<number | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const testTwoSpecialPlayedRef = useRef(false);
  const restoredMatchRef = useRef(false);
  const [hasHydrated, setHasHydrated] = useState(false);
  const [step, setStep] = useState<Step>("match");
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [clientId, setClientId] = useState("");
  const [name, setName] = useState("");
  const [ataCode, setAtaCode] = useState("");
  const [nameError, setNameError] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [matchState, setMatchState] = useState<MatchState>("idle");
  const [partner, setPartner] = useState<Partner | null>(null);
  const [chatStarted, setChatStarted] = useState(false);
  const [choice, setChoice] = useState("");
  const [profilePic, setProfilePic] = useState("");
  const [previewPhoto, setPreviewPhoto] = useState("");
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [musicBlocked, setMusicBlocked] = useState(false);
  const [authUser, setAuthUser] = useState<LocalAuthUser | null>(verifiedUser);
  const [authError, setAuthError] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [feedPosts, setFeedPosts] = useState<FeedPost[]>([]);
  const [feedDraft, setFeedDraft] = useState("");
  const [feedError, setFeedError] = useState("");
  const [isFeedLoading, setIsFeedLoading] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [mongoConfigured, setMongoConfigured] = useState(true);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [isReporting, setIsReporting] = useState(false);
  const [matchCity, setMatchCity] = useState("");
  const [maxDistanceKm, setMaxDistanceKm] = useState(120);
  const [strictCity, setStrictCity] = useState(false);
  const [geo, setGeo] = useState<{ lat?: number; lng?: number }>({});

  const istestTwo = istestTwoName(name);
  const isAta = isReservedAtaName(name);
  const currentQuestion = questions[currentQuestionIndex];
  const quizProgress = ((currentQuestionIndex + 1) / questions.length) * 100;

  useEffect(() => {
    nameRef.current = name;
  }, [name]);

  useEffect(() => {
    verifiedUserRef.current = verifiedUser;
  }, [verifiedUser]);

  useEffect(() => {
    ataCodeRef.current = ataCode;
  }, [ataCode]);

  useEffect(() => {
    profilePicRef.current = profilePic;
  }, [profilePic]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeo({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => {
        // Location is optional. City text filter still works.
      },
      { maximumAge: 60_000, timeout: 5000 },
    );
  }, []);

  useEffect(() => {
    setAuthUser(verifiedUser);
    if (!verifiedUser) return;

    const accountName =
      verifiedProfile?.displayName ||
      verifiedUser.displayName ||
      verifiedUser.email?.split("@")[0] ||
      "Meydan";

    setName(accountName);
    setProfilePic(verifiedProfile?.photoURL || verifiedUser.photoURL || "");
  }, [verifiedProfile, verifiedUser]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    let stopped = false;
    audio.volume = 0.42;
    audio.muted = false;
    const tryPlay = () => {
      if (stopped) return;
      audio
        .play()
        .then(() => {
          setMusicEnabled(true);
          setMusicBlocked(false);
          cleanup();
        })
        .catch(() => {
          setMusicBlocked(true);
        });
    };
    const cleanup = () => {
      window.removeEventListener("pointerdown", tryPlay);
      window.removeEventListener("keydown", tryPlay);
      window.removeEventListener("touchstart", tryPlay);
      window.removeEventListener("scroll", tryPlay);
    };

    tryPlay();
    window.addEventListener("pointerdown", tryPlay, { passive: true });
    window.addEventListener("keydown", tryPlay);
    window.addEventListener("touchstart", tryPlay, { passive: true });
    window.addEventListener("scroll", tryPlay, { passive: true });

    return () => {
      stopped = true;
      cleanup();
    };
  }, []);

  useEffect(() => {
    try {
      const legacySession = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacySession && !window.localStorage.getItem(STORAGE_KEY)) {
        window.localStorage.setItem(STORAGE_KEY, legacySession);
      }
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } finally {
      setHasHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;

    if (!name.trim() || step === "blocked") {
      if (step !== "auth" && step !== "feed") {
        window.localStorage.removeItem(STORAGE_KEY);
      }
      return;
    }

    const approved =
      step === "auth" || step === "feed" || step === "approved" || step === "match";
    const stored: StoredSession = {
      name,
      ataCode: isReservedAtaName(name) ? ataCode : undefined,
      step,
      approved,
      profilePic: profilePic || undefined,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  }, [ataCode, hasHydrated, name, profilePic, step]);

  useEffect(() => {
    const socket = new WebSocket(getMatchSocketUrl());
    socketRef.current = socket;

    const clearPendingMatch = () => {
      if (matchedDelayTimeoutRef.current) {
        window.clearTimeout(matchedDelayTimeoutRef.current);
        matchedDelayTimeoutRef.current = null;
      }
    };

    const applyMatched = (data: Extract<ServerMessage, { type: "matched" }>) => {
      setMatchState("matched");
      setPartner(data.partner);
      setChatStarted(false);
      setChoice("");
      setPartnerTyping(false);
      setStatusText(
        data.text ??
          (data.partner.bot ? "Ata ile eslestin." : "Yeni bir eslesme bulundu."),
      );
      setMessages([
        localMessage(
          data.text ??
            (data.partner.bot
              ? "Ata ile eslestin."
              : "Yeni bir eslesme bulundu. Isimler gizli değil"),
        ),
        ...(data.special
          ? [
              {
                id: crypto.randomUUID(),
                from: "ata-bot",
                name: "Ata",
                text: "testTwo, kalbimin bildigi yol yine sana cikti.",
                sentAt: new Date().toISOString(),
              },
            ]
          : []),
      ]);
      setStep("match");
    };

    socket.addEventListener("open", () => {
      setConnection("connected");
      if (restoredMatchRef.current && nameRef.current.trim()) {
        void (async () => {
          const currentUser = verifiedUserRef.current;
          const authToken = await currentUser?.getIdToken().catch(() => "");
          if (!currentUser?.uid || !authToken) {
            setStatusText("Match icin giris oturumu yenilenmeli.");
            return;
          }

          restoredMatchRef.current = false;
          matchStartedAtRef.current = Date.now();
          matchRequestIdRef.current += 1;
          socket.send(
            JSON.stringify({
              type: "join",
              name: nameRef.current,
              accessCode: isReservedAtaName(nameRef.current)
                ? ataCodeRef.current
                : undefined,
              profilePic: profilePicRef.current || undefined,
              userId: currentUser.uid,
              authToken,
              matchPrefs: {
                city: matchCity,
                lat: geo.lat,
                lng: geo.lng,
                maxDistanceKm,
                strictCity,
              },
            }),
          );
        })();
      }
    });
    socket.addEventListener("close", () => setConnection("offline"));
    socket.addEventListener("error", () => setConnection("offline"));
    socket.addEventListener("message", (event) => {
      const data = JSON.parse(event.data) as ServerMessage;

      if (data.type === "connected") {
        setClientId(data.clientId);
        return;
      }

      if (data.type === "online-users") {
        setOnlineUsers(data.users);
        return;
      }

      if (data.type === "waiting") {
        setMatchState("waiting");
        setPartner(null);
        testTwoSpecialPlayedRef.current = false;
        setMessages([localMessage(data.text)]);
        setStatusText(data.text);
        return;
      }

      if (data.type === "validated") {
        setIsValidating(false);
        if (data.requestId !== validationRequestIdRef.current) return;
        setStep("quiz");
        return;
      }

      if (data.type === "matched") {
        clearPendingMatch();
        const requestId = matchRequestIdRef.current;
        const elapsed = Date.now() - matchStartedAtRef.current;
        const remaining = Math.max(0, MIN_MATCH_LOADING_MS - elapsed);

        matchedDelayTimeoutRef.current = window.setTimeout(() => {
          if (requestId === matchRequestIdRef.current) applyMatched(data);
          matchedDelayTimeoutRef.current = null;
        }, remaining);
        return;
      }

      if (data.type === "message") {
        setPartnerTyping(false);
        setMessages((current) => [...current, data.message]);
        return;
      }

      if (data.type === "reaction") {
        setMessages((current) =>
          current.map((msg) =>
            msg.id === data.messageId
              ? {
                  ...msg,
                  reactions: {
                    ...msg.reactions,
                    [data.emoji]: (msg.reactions?.[data.emoji] || 0) + 1,
                  },
                }
              : msg,
          ),
        );
        return;
      }

      if (data.type === "typing") {
        setPartnerTyping(data.active);
        if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
        if (data.active) {
          typingTimeoutRef.current = window.setTimeout(() => {
            setPartnerTyping(false);
            typingTimeoutRef.current = null;
          }, 1800);
        }
        return;
      }

      if (data.type === "peer-left") {
        clearPendingMatch();
        setMatchState("waiting");
        setPartner(null);
        setChatStarted(false);
        setChoice("");
        setPartnerTyping(false);
        testTwoSpecialPlayedRef.current = false;
        setMessages((current) => [...current, localMessage(data.text)]);
        setStatusText(data.text);
        return;
      }

      if (data.type === "error") {
        setIsValidating(false);
        setStep("match");
        setNameError(data.text);
        setStatusText(data.text);
      }
    });

    return () => {
      clearPendingMatch();
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      socket.close();
    };
  }, []);

  useEffect(() => {
    if (step !== "match" || matchState !== "matched" || !partner) return;
    if (!istestTwoName(name) || !partner.name || testTwoSpecialPlayedRef.current)
      return;

    const introAudio = audioRef.current;
    const testTwoAudio = testTwoAudioRef.current;

    introAudio?.pause();
    setMusicEnabled(false);

    if (!testTwoAudio) return;

    testTwoSpecialPlayedRef.current = true;
    testTwoAudio.currentTime = 0;
    testTwoAudio.volume = 0.72;
    testTwoAudio.play().catch(() => setMusicBlocked(true));
  }, [matchState, name, partner, step]);

  useEffect(() => {
    if (!chatStarted) return;

    const chat = chatRef.current;
    if (!chat) return;

    chat.scrollTop = chat.scrollHeight;
  }, [chatStarted, messages, partnerTyping]);

  const {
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
  } = createMatchExperienceActions({
    ataCode,
    ataCodeRef,
    audioRef,
    authError,
    authUser,
    chatRef,
    chatStarted,
    choice,
    clientId,
    connection,
    currentQuestion,
    currentQuestionIndex,
    draft,
    feedDraft,
    feedError,
    feedPosts,
    geo,
    hasHydrated,
    isAta,
    isFeedLoading,
    isPosting,
    isReportOpen,
    isReporting,
    isSigningIn,
    isValidating,
    istestTwo,
    matchCity,
    matchRequestIdRef,
    matchStartedAtRef,
    matchState,
    matchedDelayTimeoutRef,
    maxDistanceKm,
    messages,
    mongoConfigured,
    musicBlocked,
    musicEnabled,
    name,
    nameError,
    nameRef,
    onlineUsers,
    partner,
    partnerTyping,
    previewPhoto,
    profilePic,
    profilePicRef,
    quizProgress,
    reportReason,
    restoredMatchRef,
    router,
    selectedAnswer,
    setAtaCode,
    setAuthError,
    setAuthUser,
    setChatStarted,
    setChoice,
    setClientId,
    setConnection,
    setCurrentQuestionIndex,
    setDraft,
    setFeedDraft,
    setFeedError,
    setFeedPosts,
    setGeo,
    setHasHydrated,
    setIsFeedLoading,
    setIsPosting,
    setIsReportOpen,
    setIsReporting,
    setIsSigningIn,
    setIsValidating,
    setMatchCity,
    setMatchState,
    setMaxDistanceKm,
    setMessages,
    setMongoConfigured,
    setMusicBlocked,
    setMusicEnabled,
    setName,
    setNameError,
    setOnlineUsers,
    setPartner,
    setPartnerTyping,
    setPreviewPhoto,
    setProfilePic,
    setReportReason,
    setSelectedAnswer,
    setStatusText,
    setStep,
    setStrictCity,
    socketRef,
    statusText,
    step,
    strictCity,
    testTwoAudioRef,
    testTwoSpecialPlayedRef,
    typingTimeoutRef,
    validationRequestIdRef,
    verifiedProfile,
    verifiedUser,
  });

  useEffect(() => {
    if (step === "feed") {
      loadFeed();
    }
  }, [step]);

  useEffect(() => {
    if (
      step === "match" &&
      matchState === "idle" &&
      connection === "connected" &&
      name.trim()
    ) {
      void startMatching();
    }
  }, [connection, matchState, name, step]);

  if (MAINTENANCE_MODE) {
    return (
      <main className="shell match-shell">
        <section className="phone maintenance-phone" aria-label="bakim modu">
          <div className="ambient" />
          <div className="status">
            <span>Meydan</span>
            <span className="live-dot offline">bakim</span>
          </div>
          <section className="panel maintenance-panel">
            <div className="brand-mark">
              <LockKeyhole aria-hidden="true" />
            </div>
            <p className="eyebrow danger">Kappatık sapık oclar</p>
            <h1>Kalıcı olarak kapadık.</h1>
            <p className="maintenance-message">amk sapıkları sıktırın gıdın</p>
          </section>
        </section>
      </main>
    );
  }

  return (
    <MatchExperienceView
      model={{
        ataCode,
        ataCodeRef,
        audioRef,
        authError,
        authUser,
        chatRef,
        chatStarted,
        choice,
        clientId,
        closeMatchReport,
        closePhotoPreview,
        connection,
        currentQuestion,
        currentQuestionIndex,
        draft,
        feedDraft,
        feedError,
        feedPosts,
        findNewMatch,
        formatMessageTime,
        geo,
        handleDraftChange,
        handleNameSubmit,
        handleProfilePicChange,
        handleQuizSubmit,
        handleSendMessage,
        handleSignOut,
        hasHydrated,
        isAta,
        isFeedLoading,
        isPosting,
        isReportOpen,
        isReporting,
        isSigningIn,
        isValidating,
        istestTwo,
        loadFeed,
        matchCity,
        matchRequestIdRef,
        matchStartedAtRef,
        matchState,
        matchedDelayTimeoutRef,
        maxDistanceKm,
        messages,
        mongoConfigured,
        musicBlocked,
        musicEnabled,
        name,
        nameError,
        nameRef,
        onlineUsers,
        openMatchGate,
        openMatchReport,
        partner,
        partnerTyping,
        previewPhoto,
        profilePic,
        profilePicRef,
        publishPost,
        quizProgress,
        refreshProfile,
        removeProfilePic,
        reportMatchPartner,
        reportReason,
        restoredMatchRef,
        router,
        selectedAnswer,
        sendSocket,
        setAtaCode,
        setAuthError,
        setAuthUser,
        setChatStarted,
        setChoice,
        setClientId,
        setConnection,
        setCurrentQuestionIndex,
        setDraft,
        setFeedDraft,
        setFeedError,
        setFeedPosts,
        setGeo,
        setHasHydrated,
        setIsFeedLoading,
        setIsPosting,
        setIsReportOpen,
        setIsReporting,
        setIsSigningIn,
        setIsValidating,
        setMatchCity,
        setMatchState,
        setMaxDistanceKm,
        setMessages,
        setMongoConfigured,
        setMusicBlocked,
        setMusicEnabled,
        setName,
        setNameError,
        setOnlineUsers,
        setPartner,
        setPartnerTyping,
        setPreviewPhoto,
        setProfilePic,
        setReportReason,
        setSelectedAnswer,
        setStatusText,
        setStep,
        setStrictCity,
        showPhotoPreview,
        signIn,
        socketRef,
        startIntroMusic,
        startMatching,
        statusText,
        step,
        strictCity,
        testTwoAudioRef,
        testTwoSpecialPlayedRef,
        toggleIntroMusic,
        typingTimeoutRef,
        validationRequestIdRef,
        verifiedProfile,
        verifiedUser,
      }}
    />
  );
}
