"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { useStudioDashboardEffects } from "../../hooks/studio/useStudioDashboardEffects";
import { useStudioStrategySummary } from "../../hooks/studio/useStudioStrategySummary";
import { useStudioViewSummary } from "../../hooks/studio/useStudioViewSummary";
import { isApprovedCreator } from "../../lib/creator/creatorAccess";
import { resolveStreamPlatform } from "../../lib/studio/studioPlatform";
import {
  resolveStudioConnection,
  type StudioConnectionStatus,
} from "../../lib/studio/studioPublicStatus";
import type {
  CreatorToolData,
  LiveLinkItem,
  StudioCreatorPreview,
  StudioModerator,
  StudioOverviewTab,
  StudioQuizSnapshot,
  StudioTab,
  WebAiState,
} from "../../util/studio/dashboardTypes";
import { formatDate, toPlatformConfig } from "../../util/studio/dashboardUtils";
import { type FeedbackTone } from "../modal/FeedbackModal";
import { StudioDashboardView } from "./StudioDashboardView";
import { createStudioDashboardActions } from "../../lib/actions/studio/studioDashboardActions";
import { OVERVIEW_TABS, TABS } from "../../lib/types/studioDashboardConfig";
import { createStudioDashboardLoaders } from "./studioDashboardLoaders";

export default function StudioDashboard() {
  const router = useRouter();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const { t } = useI18n();
  const [tab, setTab] = useState<StudioTab>("overview");
  const [overviewTab, setOverviewTab] = useState<StudioOverviewTab>("charts");
  const [creatorId, setCreatorId] = useState("");
  const [links, setLinks] = useState<LiveLinkItem[]>([]);
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [toolData, setToolData] = useState<CreatorToolData | null>(null);
  const [creatorToolError, setCreatorToolError] = useState("");
  const [identityStatus, setIdentityStatus] = useState("");
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [socketStatus, setSocketStatus] = useState<
    "connecting" | "connected" | "reconnecting"
  >("connecting");
  const [selectedPlatform, setSelectedPlatform] = useState<"kick" | "twitch" | "">("");
  const [moderators, setModerators] = useState<StudioModerator[]>([]);
  const [moderatorInput, setModeratorInput] = useState("");
  const [moderatorPreview, setModeratorPreview] = useState<StudioModerator | null>(
    null,
  );
  const [moderatorPreviewStatus, setModeratorPreviewStatus] = useState("");
  const [moderatorCreator, setModeratorCreator] = useState<StudioCreatorPreview | null>(
    null,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [communityModalOpen, setCommunityModalOpen] = useState(false);
  const [communityName, setCommunityName] = useState("");
  const [communityDescription, setCommunityDescription] = useState("");
  const [communityAvatarFile, setCommunityAvatarFile] = useState<File | null>(null);
  const [communityAvatarPreview, setCommunityAvatarPreview] = useState("");
  const [communityBusy, setCommunityBusy] = useState(false);
  const [communityError, setCommunityError] = useState("");
  const [feedbackModal, setFeedbackModal] = useState<{
    title: string;
    message: string;
    tone?: FeedbackTone;
  } | null>(null);
  const [moderatorsCanManage, setModeratorsCanManage] = useState(false);
  const [moderatorBusy, setModeratorBusy] = useState("");
  const [quiz, setQuiz] = useState<StudioQuizSnapshot | null>(null);
  const [quizQuestion, setQuizQuestion] = useState("");
  const [quizOptions, setQuizOptions] = useState(["", ""]);
  const [quizCorrectIndex, setQuizCorrectIndex] = useState(0);
  const [quizDurationSeconds, setQuizDurationSeconds] = useState(30);
  const [queuedQuizLabel, setQueuedQuizLabel] = useState("");
  const [quizBusy, setQuizBusy] = useState("");
  const [quizError, setQuizError] = useState("");
  const [webAi, setWebAi] = useState<WebAiState>({
    status: "idle",
    markdown: "",
    error: "",
    model: "",
    progress: 0,
    detail: "",
  });
  const creatorToolsInFlightRef = useRef(false);
  const realtimeRefreshTimerRef = useRef<number | undefined>(undefined);
  const lastRealtimeRefreshAtRef = useRef(0);
  const pendingLinkRefreshRef = useRef(false);
  const communityAvatarInputRef = useRef<HTMLInputElement>(null);

  const moderatedCreators = profile?.studioModeratorFor ?? [];
  const moderatedCreatorId = moderatedCreators[0]?.creatorId ?? "";
  const isCreator = isApprovedCreator(profile);
  const isAdminProfile = profile?.isAdmin || profile?.role === "admin";
  const targetCreatorId =
    creatorId || (isCreator ? user?.uid : moderatedCreatorId) || user?.uid || "";
  const currentModeratorAssignment = moderatedCreators.find(
    (item) => item.creatorId === targetCreatorId,
  );
  const isStudioModerator = Boolean(
    moderatedCreators.some((item) => item.creatorId === targetCreatorId),
  );
  const canUseFullStudio = Boolean(
    user && (isAdminProfile || targetCreatorId === user.uid),
  );
  const canUseCreatorTools = Boolean(
    user && (isAdminProfile || (targetCreatorId === user.uid && isCreator)),
  );
  const canUseQuiz = canUseCreatorTools;
  const canEnterStudio = canUseFullStudio;
  const canReview = Boolean(
    user &&
    (isAdminProfile || profile?.role === "moderator" || targetCreatorId === user.uid),
  );
  const canManageStudioModerators = Boolean(
    canUseCreatorTools && (moderatorsCanManage || isAdminProfile),
  );
  const creatorLinks = canUseFullStudio
    ? (toolData?.profile?.creatorLinks ?? profile?.creatorLinks)
    : moderatorCreator?.creatorLinks;
  const platform = selectedPlatform
    ? resolveStreamPlatform({
        ...creatorLinks,
        primaryPlatform: selectedPlatform,
      })
    : toPlatformConfig(
        toolData?.streamAnalytics?.platform,
        toolData?.profile ?? undefined,
      );
  const streamHandle = selectedPlatform
    ? platform.handle
    : toolData?.streamAnalytics?.platform?.handle ||
      platform.handle ||
      creatorLinks?.kickUsername ||
      creatorLinks?.twitchUsername;
  const channelTitle =
    creatorLinks?.channelName ||
    (canUseFullStudio
      ? toolData?.profile?.displayName || profile?.displayName
      : moderatorCreator?.displayName || currentModeratorAssignment?.creatorName) ||
    (streamHandle ? `@${streamHandle.replace(/^@+/, "")}` : "");
  const platformIntegration = toolData?.platformIntegration;
  const chatRuntime = platformIntegration?.chatRuntime;
  const kickChatStatus = chatRuntime?.status ?? "starting";
  const kickChatHealthy =
    chatRuntime?.status === "connected" || chatRuntime?.status === "subscribed";
  const kickChatDetail = chatRuntime?.lastMessageAt
    ? `last message ${formatDate(chatRuntime.lastMessageAt)}`
    : chatRuntime?.lastEvent
      ? `last event ${chatRuntime.lastEvent}`
      : "";
  const connection: StudioConnectionStatus = resolveStudioConnection(
    platform.label,
    streamHandle,
    platformIntegration,
  );
  const channelMissing = connection.code === "no_channel";
  const studioPlatforms = useMemo(
    () => [
      {
        id: "kick" as const,
        label: "Kick",
        handle: creatorLinks?.kickUsername,
      },
      {
        id: "twitch" as const,
        label: "Twitch",
        handle: creatorLinks?.twitchUsername,
      },
    ],
    [creatorLinks?.kickUsername, creatorLinks?.twitchUsername],
  );
  const translatedTabs = useMemo(
    () =>
      TABS.map((item) => ({
        ...item,
        label:
          item.id === "overview"
            ? t("studio.tabs.overview")
            : item.id === "links"
              ? t("studio.tabs.links")
              : item.id === "giveaway"
                ? t("studio.tabs.giveaway")
                : t("studio.tabs.quiz"),
      })),
    [t],
  );
  const translatedOverviewTabs = useMemo(
    () =>
      OVERVIEW_TABS.map((item) => ({
        ...item,
        label:
          item.id === "charts"
            ? t("studio.overview.charts")
            : item.id === "daily"
              ? t("studio.overview.daily")
              : t("studio.overview.ai"),
      })),
    [t],
  );
  const visibleTabs = useMemo(
    () =>
      canUseCreatorTools
        ? translatedTabs
        : translatedTabs.filter((item) => item.id === "overview"),
    [canUseCreatorTools, translatedTabs],
  );

  const {
    loadLinks,
    loadCreatorTools,
    loadModerators,
    loadQuiz,
    refreshAll,
    scheduleRealtimeRefresh,
  } = createStudioDashboardLoaders({
    canUseCreatorTools,
    targetCreatorId,
    setIsLoading,
    setStatus,
    platform,
    setLinks,
    canUseFullStudio,
    creatorToolsInFlightRef,
    selectedPlatform,
    user,
    setCreatorToolError,
    setToolData,
    setQuiz,
    setQuizError,
    setModerators,
    setModeratorsCanManage,
    setModeratorCreator,
    settingsOpen,
    canManageStudioModerators,
    moderatorInput,
    setModeratorPreview,
    setModeratorPreviewStatus,
    realtimeRefreshTimerRef,
    lastRealtimeRefreshAtRef,
    pendingLinkRefreshRef,
    setRealtimeTick,
  });

  const dashboardActions = createStudioDashboardActions({
    links,
    targetCreatorId,
    platform,
    setBusyId,
    setStatus,
    setLinks,
    streamHandle,
    user,
    router,
    communityAvatarPreview,
    communityAvatarInputRef,
    setCommunityAvatarFile,
    setCommunityAvatarPreview,
    communityBusy,
    setCommunityModalOpen,
    setCommunityError,
    communityAvatarFile,
    communityName,
    communityDescription,
    canUseCreatorTools,
    setCommunityBusy,
    setCommunityName,
    setCommunityDescription,
    setFeedbackModal,
    refreshProfile,
    moderatorPreview,
    moderatorInput,
    setModeratorBusy,
    setModeratorInput,
    setModeratorPreview,
    setModeratorPreviewStatus,
    loadModerators,
    moderators,
    quizOptions,
    setQuizOptions,
    setQuizCorrectIndex,
    quizQuestion,
    quizCorrectIndex,
    quizDurationSeconds,
    setQuizQuestion,
    setQuizBusy,
    setQuizError,
    setQuiz,
    setQueuedQuizLabel,
    queuedQuizLabel,
  });

  const strategySummary = useStudioStrategySummary({
    toolData,
    links,
    channelTitle,
    platform,
    platformIntegration,
    webAi,
  });

  useStudioDashboardEffects({
    authLoading,
    user,
    router,
    canEnterStudio,
    visibleTabs,
    tab,
    setTab,
    setIdentityStatus,
    canUseFullStudio,
    targetCreatorId,
    canUseCreatorTools,
    selectedPlatform,
    settingsOpen,
    canManageStudioModerators,
    moderatorInput,
    setCreatorId,
    setModeratorPreview,
    setModeratorPreviewStatus,
    setModerators,
    setModeratorsCanManage,
    setModeratorCreator,
    setSelectedPlatform,
    setStatus,
    loadModerators,
    refreshAll,
    refreshProfile,
    overviewTab,
    toolData,
    strategyRawData: strategySummary.strategyRawData,
    setWebAi,
    platform,
    scheduleRealtimeRefresh,
    realtimeRefreshTimerRef,
    pendingLinkRefreshRef,
    setSocketStatus,
    setQuiz,
  });

  const viewSummary = useStudioViewSummary({
    links,
    toolData,
    platformIntegration,
    platform,
    streamHandle,
    quiz,
  });

  return (
    <StudioDashboardView
      model={{
        ...dashboardActions,
        ...strategySummary,
        ...viewSummary,
        OVERVIEW_TABS: translatedOverviewTabs,
        TABS: translatedTabs,
        authLoading,
        busyId,
        canEnterStudio,
        canManageStudioModerators,
        canReview,
        canUseCreatorTools,
        canUseFullStudio,
        canUseQuiz,
        channelMissing,
        channelTitle,
        chatRuntime,
        communityAvatarFile,
        communityAvatarInputRef,
        communityAvatarPreview,
        communityBusy,
        communityDescription,
        communityError,
        communityModalOpen,
        communityName,
        connection,
        creatorId,
        creatorLinks,
        creatorToolError,
        creatorToolsInFlightRef,
        currentModeratorAssignment,
        feedbackModal,
        identityStatus,
        isCreator,
        isLoading,
        isStudioModerator,
        kickChatDetail,
        kickChatHealthy,
        kickChatStatus,
        lastRealtimeRefreshAtRef,
        links,
        loadCreatorTools,
        loadLinks,
        loadModerators,
        loadQuiz,
        moderatedCreatorId,
        moderatedCreators,
        moderatorBusy,
        moderatorCreator,
        moderatorInput,
        moderatorPreview,
        moderatorPreviewStatus,
        moderators,
        moderatorsCanManage,
        overviewTab,
        pendingLinkRefreshRef,
        platform,
        platformIntegration,
        profile,
        queuedQuizLabel,
        quiz,
        quizBusy,
        quizCorrectIndex,
        quizDurationSeconds,
        quizError,
        quizOptions,
        quizQuestion,
        realtimeRefreshTimerRef,
        realtimeTick,
        refreshAll,
        refreshProfile,
        router,
        scheduleRealtimeRefresh,
        selectedPlatform,
        setBusyId,
        setCommunityAvatarFile,
        setCommunityAvatarPreview,
        setCommunityBusy,
        setCommunityDescription,
        setCommunityError,
        setCommunityModalOpen,
        setCommunityName,
        setCreatorId,
        setCreatorToolError,
        setFeedbackModal,
        setIdentityStatus,
        setIsLoading,
        setLinks,
        setModeratorBusy,
        setModeratorCreator,
        setModeratorInput,
        setModeratorPreview,
        setModeratorPreviewStatus,
        setModerators,
        setModeratorsCanManage,
        setOverviewTab,
        setQueuedQuizLabel,
        setQuiz,
        setQuizBusy,
        setQuizCorrectIndex,
        setQuizDurationSeconds,
        setQuizError,
        setQuizOptions,
        setQuizQuestion,
        setRealtimeTick,
        setSelectedPlatform,
        setSettingsOpen,
        setSocketStatus,
        setStatus,
        setTab,
        setToolData,
        setWebAi,
        settingsOpen,
        socketStatus,
        status,
        streamHandle,
        studioPlatforms,
        tab,
        targetCreatorId,
        toolData,
        user,
        visibleTabs,
        webAi,
      }}
    />
  );
}
