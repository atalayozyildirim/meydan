"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { type FeedbackTone } from "../../components/modal/FeedbackModal";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { createStorePageActions } from "../../lib/actions/store/storePageActions";
import { isApprovedCreator } from "../../lib/creator/creatorAccess";
import type {
  BoostConfig,
  BadgeProduct,
  FireFilter,
  FireSummary,
  FireTransactionItem,
  OwnedCommunity,
  PlatformConnectionItem,
  StripeConnectState,
  TokenPackage,
} from "../../util/store/types";
import { StorePageView } from "./StorePageView";

const CreatorModal = dynamic(
  () => import("../../components/modal/CreatorModal").then((mod) => mod.CreatorModal),
  { ssr: false },
);

export default function StorePage() {
  const { user, profile, purchaseBadge, refreshProfile } = useAuth();
  const { locale, t } = useI18n();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [primaryPlatform, setPrimaryPlatform] = useState("kick");
  const [kickUsername, setKickUsername] = useState("");
  const [twitchUsername, setTwitchUsername] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [creatorNote, setCreatorNote] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState(50);
  const [loadingKey, setLoadingKey] = useState("");
  const [status, setStatus] = useState("");
  const [feedbackModal, setFeedbackModal] = useState<{
    title: string;
    message: string;
    tone?: FeedbackTone;
  } | null>(null);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [isPackagesOpen, setIsPackagesOpen] = useState(false);
  const [isBadgesOpen, setIsBadgesOpen] = useState(false);
  const [isCreatorModalOpen, setIsCreatorModalOpen] = useState(false);
  const [walletId, setWalletId] = useState("");
  const [tokenPackages, setTokenPackages] = useState<TokenPackage[]>([]);
  const [badgeProducts, setBadgeProducts] = useState<BadgeProduct[]>([]);
  const [fireSummary, setFireSummary] = useState<FireSummary>({
    sentFire: 0,
    receivedFire: 0,
    withdrawnFire: 0,
  });
  const [fireTransactions, setFireTransactions] = useState<FireTransactionItem[]>([]);
  const [fireFilter, setFireFilter] = useState<FireFilter>("all");
  const [identityStatus, setIdentityStatus] = useState("");
  const [phoneOtpCode, setPhoneOtpCode] = useState("");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtpVerified, setPhoneOtpVerified] = useState(false);
  const [phoneOtpMessage, setPhoneOtpMessage] = useState("");
  const [phoneVerificationId, setPhoneVerificationId] = useState("");
  const [platformConnections, setPlatformConnections] = useState<
    PlatformConnectionItem[]
  >([]);
  const [stripeConnect, setStripeConnect] = useState<StripeConnectState | null>(null);
  const [boostConfig, setBoostConfig] = useState<BoostConfig>({
    cost: 500,
    durationMinutes: 30,
  });
  const [boostTargets, setBoostTargets] = useState<Record<string, { active: boolean; expiresAt?: string }>>({});
  const [ownedCommunity, setOwnedCommunity] = useState<OwnedCommunity | null>(null);

  const tokenBalance = profile?.tokenBalance ?? 0;
  const supportBalance = profile?.supportBalance ?? 0;
  const fireBalance = profile?.fireBalance ?? 0;
  const influencerReady =
    profile?.role === "influencer" && Boolean(profile.phoneVerifiedAt);
  const creatorApproved = isApprovedCreator(profile);
  const creatorIdentityStatus =
    identityStatus === "pending" || identityStatus === "rejected"
      ? identityStatus
      : "none";
  const boostActive = useMemo(() => {
    if (!profile?.boostExpiresAt) return false;
    const date = new Date(profile.boostExpiresAt);
    return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
  }, [profile?.boostExpiresAt]);
  const phoneOtpEnabled = process.env.NODE_ENV === "production";
  const stripePayoutReady = stripeConnect?.connected === true;
  const ownedBadges = useMemo(
    () =>
      new Set([...(profile?.badges ?? []), ...(profile?.badge ? [profile.badge] : [])]),
    [profile?.badge, profile?.badges],
  );

  useEffect(() => {
    if (!phoneOtpEnabled) return;
    setPhoneOtpSent(false);
    setPhoneOtpVerified(false);
    setPhoneOtpCode("");
    setPhoneVerificationId("");
    setPhoneOtpMessage("");
  }, [phoneNumber, phoneOtpEnabled]);

  const {
    sendPhoneOtp,
    verifyPhoneOtp,
    authToken,
    confirmReturnedPayment,
    loadPlatformConnections,
    loadStripeConnect,
    loadOwnedCommunity,
    startStripeConnect,
    openCreatorApplication,
    purchaseTokens,
    buyBadge,
    requestWithdrawal,
    requestInfluencerVerification,
    activateBoost,
  } = createStorePageActions({
    CreatorModal,
    boostActive,
    boostConfig,
    creatorApproved,
    creatorIdentityStatus,
    creatorNote,
    feedbackModal,
    fireBalance,
    fireFilter,
    fireSummary,
    fireTransactions,
    identityStatus,
    influencerReady,
    isBadgesOpen,
    isCreatorModalOpen,
    isPackagesOpen,
    isWithdrawOpen,
    kickUsername,
    loadingKey,
    locale,
    ownedBadges,
    ownedCommunity,
    phoneNumber,
    phoneOtpCode,
    phoneOtpEnabled,
    phoneOtpMessage,
    phoneOtpSent,
    phoneOtpVerified,
    phoneVerificationId,
    platformConnections,
    primaryPlatform,
    profile,
    purchaseBadge,
    refreshProfile,
    setBoostConfig,
    setBoostTargets,
    setBadgeProducts,
    setCreatorNote,
    setFeedbackModal,
    setFireFilter,
    setFireSummary,
    setFireTransactions,
    setIdentityStatus,
    setIsBadgesOpen,
    setIsCreatorModalOpen,
    setIsPackagesOpen,
    setIsWithdrawOpen,
    setKickUsername,
    setLoadingKey,
    setOwnedCommunity,
    setPhoneNumber,
    setPhoneOtpCode,
    setPhoneOtpMessage,
    setPhoneOtpSent,
    setPhoneOtpVerified,
    setPhoneVerificationId,
    setPlatformConnections,
    setPrimaryPlatform,
    setStatus,
    setStripeConnect,
    setTokenPackages,
    setTwitchUsername,
    setWalletId,
    setWithdrawAmount,
    setYoutubeUrl,
    status,
    stripeConnect,
    stripePayoutReady,
    supportBalance,
    t,
    tokenBalance,
    tokenPackages,
    twitchUsername,
    user,
    walletId,
    withdrawAmount,
    youtubeUrl,
  });

  const visibleFireTransactions = useMemo(
    () =>
      fireTransactions.filter((item) => {
        if (fireFilter === "all") return true;
        if (fireFilter === "withdraw") return item.type === "withdraw";
        if (fireFilter === "sent")
          return item.senderId === user?.uid && item.type === "send";
        return item.receiverId === user?.uid && item.type === "send";
      }),
    [fireFilter, fireTransactions, user?.uid],
  );

  return (
    <StorePageView
      model={{
        CreatorModal,
        activateBoost,
        authToken,
        boostActive,
        boostConfig,
        boostTargets,
        badgeProducts,
        buyBadge,
        confirmReturnedPayment,
        creatorApproved,
        creatorIdentityStatus,
        creatorNote,
        feedbackModal,
        fireBalance,
        fireFilter,
        fireSummary,
        fireTransactions,
        identityStatus,
        influencerReady,
        isBadgesOpen,
        isCreatorModalOpen,
        isPackagesOpen,
        isWithdrawOpen,
        kickUsername,
        loadOwnedCommunity,
        loadPlatformConnections,
        loadStripeConnect,
        loadingKey,
        locale,
        openCreatorApplication,
        ownedBadges,
        ownedCommunity,
        phoneNumber,
        phoneOtpCode,
        phoneOtpEnabled,
        phoneOtpMessage,
        phoneOtpSent,
        phoneOtpVerified,
        phoneVerificationId,
        platformConnections,
        primaryPlatform,
        profile,
        purchaseBadge,
        purchaseTokens,
        refreshProfile,
        requestInfluencerVerification,
        requestWithdrawal,
        sendPhoneOtp,
        setBoostConfig,
        setBadgeProducts,
        setCreatorNote,
        setFeedbackModal,
        setFireFilter,
        setFireSummary,
        setFireTransactions,
        setIdentityStatus,
        setIsBadgesOpen,
        setIsCreatorModalOpen,
        setIsPackagesOpen,
        setIsWithdrawOpen,
        setKickUsername,
        setLoadingKey,
        setOwnedCommunity,
        setPhoneNumber,
        setPhoneOtpCode,
        setPhoneOtpMessage,
        setPhoneOtpSent,
        setPhoneOtpVerified,
        setPhoneVerificationId,
        setPlatformConnections,
        setPrimaryPlatform,
        setStatus,
        setStripeConnect,
        setTokenPackages,
        setTwitchUsername,
        setWalletId,
        setWithdrawAmount,
        setYoutubeUrl,
        startStripeConnect,
        status,
        stripeConnect,
        stripePayoutReady,
        supportBalance,
        t,
        tokenBalance,
        tokenPackages,
        twitchUsername,
        user,
        verifyPhoneOtp,
        visibleFireTransactions,
        walletId,
        withdrawAmount,
        youtubeUrl,
      }}
    />
  );
}
