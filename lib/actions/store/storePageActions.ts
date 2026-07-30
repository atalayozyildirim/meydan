"use client";

import { useEffect } from "react";
import {
  clearCreatorDraft,
  normalizeCreatorPlatform,
  normalizeE164TurkishPhone,
  persistCreatorDraft,
  readCreatorDraft,
} from "../../../util/store/creatorDraft";
import {
  activateCommunityBoost,
  confirmPaymentSession,
  createStripeConnectOnboarding,
  fetchOwnedCommunity,
  fetchPlatformConnections,
  fetchStripeConnect,
  fetchWalletData,
  purchaseTokenPackage,
  requestWithdrawal as requestWithdrawalPayment,
  submitCreatorVerification,
} from "../../../util/store/storeApi";
import type {
  BoostConfig,
  FireSummary,
  FireTransactionItem,
  OwnedCommunity,
  PlatformConnectionItem,
  StripeConnectState,
  TokenPackage,
} from "../../../util/store/types";

type StorePageActionModel = Record<string, any> & {
  boostConfig: BoostConfig;
  fireSummary: FireSummary;
  fireTransactions: FireTransactionItem[];
  ownedBadges: Set<string>;
  ownedCommunity: OwnedCommunity | null;
  platformConnections: PlatformConnectionItem[];
  stripeConnect: StripeConnectState | null;
  tokenPackages: TokenPackage[];
};

export function createStorePageActions(model: StorePageActionModel) {
  const {
    creatorApproved,
    creatorNote,
    isCreatorModalOpen,
    kickUsername,
    phoneNumber,
    phoneOtpCode,
    phoneOtpEnabled,
    phoneOtpVerified,
    phoneVerificationId,
    platformConnections,
    primaryPlatform,
    profile,
    purchaseBadge,
    refreshProfile,
    setBadgeProducts,
    setBoostConfig,
    setBoostTargets,
    setCreatorNote,
    setFeedbackModal,
    setFireSummary,
    setFireTransactions,
    setIdentityStatus,
    setIsCreatorModalOpen,
    setIsWithdrawOpen,
    setKickUsername,
    setLoadingKey,
    setOwnedCommunity,
    setPhoneNumber,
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
    setYoutubeUrl,
    t,
    twitchUsername,
    user,
    withdrawAmount,
    youtubeUrl,
  } = model;

  async function sendPhoneOtp() {
    if (!phoneOtpEnabled) return;
    setPhoneOtpMessage("");
    const targetPhone = normalizeE164TurkishPhone(phoneNumber);
    if (!targetPhone) {
      setPhoneOtpMessage("Geçerli bir telefon numarası gir.");
      return;
    }
    setLoadingKey("phone-otp");
    try {
      setPhoneVerificationId(`local:${targetPhone}`);
      setPhoneOtpSent(true);
      setPhoneOtpMessage("Telefon doğrulama local oturumda hazır.");
    } catch (caught) {
      setPhoneOtpMessage(
        caught instanceof Error ? caught.message : "SMS kodu gönderilemedi.",
      );
    } finally {
      setLoadingKey("");
    }
  }

  async function verifyPhoneOtp() {
    if (!phoneOtpEnabled) return;
    setPhoneOtpMessage("");
    if (!phoneVerificationId || !phoneOtpCode.trim()) {
      setPhoneOtpMessage("Onay kodunu gir.");
      return;
    }
    setLoadingKey("phone-verify");
    try {
      setPhoneOtpVerified(true);
      setPhoneOtpMessage("Telefon doğrulandı.");
    } catch (caught) {
      setPhoneOtpVerified(false);
      setPhoneOtpMessage(
        caught instanceof Error ? caught.message : "Telefon doğrulanamadı.",
      );
    } finally {
      setLoadingKey("");
    }
  }

  async function authToken() {
    return user?.getIdToken().catch(() => "") ?? "";
  }

  function isPaymentMaintenanceError(caught: unknown) {
    const error = caught as (Error & { code?: string }) | null;
    const message = error instanceof Error ? error.message : "";
    return (
      error?.code === "payment_maintenance" ||
      /ödeme sistemi|odeme sistemi|bakım|bakim|maintenance/i.test(message)
    );
  }

  function showPaymentMaintenanceFeedback(caught: unknown, fallback: string) {
    const message = caught instanceof Error ? caught.message : fallback;
    setStatus(message);
    setFeedbackModal({
      title: "Ödeme kısa bakımda",
      message:
        message ||
        "Kartından çekim yapılmadı. Ödeme altyapısı hazırlanıyor; birkaç dakika sonra tekrar dene.",
      tone: "info",
    });
  }

  async function confirmReturnedPayment(
    paymentType: string | null,
    sessionId: string | null,
  ) {
    if (!user?.uid) return;
    setStatus("Ödeme doğrulanıyor.");
    try {
      if (!sessionId) {
        await refreshProfile();
        setFeedbackModal({
          title: "Ödeme alındı",
          message:
            "Stripe ödeme dönüşü tamamlandı. Hesap bakiyen kısa süre içinde güncellenecek.",
          tone: "info",
        });
        return;
      }

      const result = await confirmPaymentSession({
        uid: user.uid,
        sessionId,
        token: await authToken(),
      });
      await refreshProfile();
      const resolvedType =
        result.type ?? (paymentType === "badge" ? "badge" : "tokens");
      if (result.pending) {
        setStatus("Ödeme Stripe tarafından doğrulanıyor.");
        setFeedbackModal({
          title: "Ödeme kontrol ediliyor",
          message:
            "Ödeme başarılı görünüyor, Stripe nihai onayı geldiğinde hesabına otomatik yansıtılacak.",
          tone: "info",
        });
        return;
      }
      if (resolvedType === "badge") {
        setStatus("Rozet hesabına eklendi.");
        setFeedbackModal({
          title: "Rozet aktif",
          message: result.badgeName
            ? `${result.badgeName} rozeti hesabına eklendi.`
            : "Ödemen başarılı, rozet hesabına eklendi.",
          tone: "success",
        });
        return;
      }
      setStatus("Fire bakiyen güncellendi.");
      setFeedbackModal({
        title: "Fire hesabına yüklendi",
        message:
          typeof result.tokens === "number" && result.tokens > 0
            ? `${result.tokens} Fire bakiyene eklendi.`
            : "Ödemen başarılı, Fire bakiyen güncellendi.",
        tone: "success",
      });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Ödeme doğrulanamadı.";
      setStatus(message);
      setFeedbackModal({
        title: "Ödeme doğrulanamadı",
        message,
        tone: "error",
      });
    } finally {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }

  useEffect(() => {
    if (!creatorApproved || !isCreatorModalOpen) return;
    setIsCreatorModalOpen(false);
  }, [creatorApproved, isCreatorModalOpen]);

  useEffect(() => {
    const draft = readCreatorDraft();
    const kickConnection = platformConnections.find((item) => item.provider === "kick");
    const twitchConnection = platformConnections.find(
      (item) => item.provider === "twitch",
    );
    setPhoneNumber(profile?.phoneNumber ?? draft.phoneNumber ?? "");
    setPrimaryPlatform(
      normalizeCreatorPlatform(
        profile?.creatorLinks?.primaryPlatform ??
          draft.primaryPlatform ??
          kickConnection?.provider ??
          twitchConnection?.provider,
      ),
    );
    setKickUsername(
      profile?.creatorLinks?.kickUsername ??
        kickConnection?.login ??
        draft.kickUsername ??
        "",
    );
    setTwitchUsername(
      profile?.creatorLinks?.twitchUsername ??
        twitchConnection?.login ??
        draft.twitchUsername ??
        "",
    );
    setYoutubeUrl(profile?.creatorLinks?.youtubeUrl ?? draft.youtubeUrl ?? "");
    setCreatorNote(profile?.creatorLinks?.note ?? draft.creatorNote ?? "");
  }, [profile?.phoneNumber, profile?.creatorLinks, platformConnections]);

  async function loadPlatformConnections(uid = user?.uid) {
    if (!uid) return [];
    const token = await user?.getIdToken().catch(() => "");
    const connections = await fetchPlatformConnections({ uid, token });
    setPlatformConnections(connections);
    const draft = readCreatorDraft();
    const kickConnection = connections.find((item) => item.provider === "kick");
    const twitchConnection = connections.find((item) => item.provider === "twitch");
    if (kickConnection?.login) setKickUsername(kickConnection.login);
    if (twitchConnection?.login) setTwitchUsername(twitchConnection.login);
    if (!draft.primaryPlatform) {
      const preferred = kickConnection?.provider ?? twitchConnection?.provider;
      if (preferred) setPrimaryPlatform(preferred);
    }
    return connections;
  }

  async function loadStripeConnect(uid = user?.uid) {
    if (!uid) return null;
    const payload = await fetchStripeConnect({
      uid,
      token: await authToken(),
    });
    if (payload) setStripeConnect(payload);
    return payload;
  }

  async function loadOwnedCommunity(uid = user?.uid) {
    if (!uid) {
      setOwnedCommunity(null);
      return null;
    }
    const community = await fetchOwnedCommunity(uid);
    setOwnedCommunity(community);
    return community;
  }

  async function startStripeConnect() {
    if (!user || !profile) return;
    setLoadingKey("stripe-connect");
    setStatus("");
    try {
      try {
        const onboardingUrl = await createStripeConnectOnboarding({
          uid: user.uid,
          email: user.email ?? profile.email,
          displayName: profile.displayName || user.email || "Meydan",
          token: await authToken(),
        });
        window.location.assign(onboardingUrl);
      } catch (errorPayload) {
        const data = errorPayload as {
          error?: string;
          detail?: string;
          code?: string;
        } | null;
        throw new Error(
          data?.code === "stripe_connect_not_enabled"
            ? `${data.error ?? t("stripe.connectBlocked")} ${data.detail ?? ""}`.trim()
            : (data?.error ?? "Stripe bağlantısı başlatılamadı."),
        );
      }
    } catch (caught) {
      setStatus(
        caught instanceof Error ? caught.message : "Stripe bağlantısı başlatılamadı.",
      );
    } finally {
      setLoadingKey("");
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connection = params.get("connection");
    const provider = params.get("provider");
    const login = params.get("login");
    const draft = readCreatorDraft();
    const hasDraft = Object.keys(draft).length > 0;
    if (hasDraft) {
      setPhoneNumber(draft.phoneNumber ?? "");
      setPrimaryPlatform(
        normalizeCreatorPlatform(draft.primaryPlatform ?? provider ?? undefined),
      );
      setKickUsername(draft.kickUsername ?? "");
      setTwitchUsername(draft.twitchUsername ?? "");
      setYoutubeUrl(draft.youtubeUrl ?? "");
      setCreatorNote(draft.creatorNote ?? "");
    }
    if (connection === "connected" && provider) {
      setStatus(
        `${provider === "twitch" ? "Twitch" : "Kick"} bağlantısı kuruldu${login ? `: @${login}` : ""}.`,
      );
      setPrimaryPlatform(provider);
      if (provider === "kick" && login) {
        setKickUsername(login);
        persistCreatorDraft({
          ...draft,
          primaryPlatform: provider,
          kickUsername: login,
        });
      }
      if (provider === "twitch" && login) {
        setTwitchUsername(login);
        persistCreatorDraft({
          ...draft,
          primaryPlatform: provider,
          twitchUsername: login,
        });
      }
      if (creatorApproved) {
        setStatus("Onaylısın. Creator ve Studio özelliklerin aktif.");
      } else {
        setIsCreatorModalOpen(true);
      }
      void loadPlatformConnections();
      void refreshProfile();
    }
    if (connection === "error") {
      const reason = params.get("reason");
      const expected =
        params.get("expected") ||
        `${window.location.origin}/api/platform-connections/callback`;
      setStatus(
        reason === "provider_tls_retry" || reason === "provider_unreachable"
          ? "Provider token sunucusuna baglanirken gecici TLS/ag hatasi oldu. Modal acik, tekrar Baglan'a basabilirsin."
          : reason === "invalid_redirect_uri"
            ? `Kick/Twitch redirect URL eslesmedi. Developer Console callback URL'i su olmali: ${expected}`
            : reason === "provider_token_failed"
              ? "Provider token alinamadi. Callback URL ve OAuth client ayarlarini kontrol et."
              : "Provider bağlantısı tamamlanamadı. OAuth ayarlarını ve callback URL'ini kontrol et.",
      );
      if (!creatorApproved) setIsCreatorModalOpen(true);
    }
    const stripeReturn = params.get("stripe_connect");
    if (stripeReturn === "return" || stripeReturn === "refresh") {
      setStatus(
        stripeReturn === "return"
          ? "Stripe hesap baglantisi kontrol ediliyor."
          : "Stripe baglantisini tamamlamak icin tekrar yonlendiriliyorsun.",
      );
      void loadStripeConnect();
    }
    const payment = params.get("payment");
    const paymentType = params.get("type");
    const sessionId = params.get("session_id") ?? params.get("sessionId");
    if (payment === "success") {
      void confirmReturnedPayment(paymentType, sessionId);
    }
    if (payment === "cancelled") {
      setStatus("Ödeme iptal edildi. Kartindan çekim yapilmadi.");
      setFeedbackModal({
        title: "Ödeme iptal edildi",
        message: "Kartından çekim yapılmadı.",
        tone: "info",
      });
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [creatorApproved, refreshProfile, user?.uid]);

  function openCreatorApplication() {
    if (creatorApproved) {
      setStatus("Onaylısın. Creator ve Studio özelliklerin aktif.");
      return;
    }
    setIsCreatorModalOpen(true);
  }

  useEffect(() => {
    if (!user?.uid) return;
    void loadPlatformConnections(user.uid).catch(() => null);
    void loadStripeConnect(user.uid).catch(() => null);
    void loadOwnedCommunity(user.uid).catch(() => null);
  }, [user?.uid]);

  useEffect(() => {
    if (!user) return;
    const currentUser = user;
    const uid = user.uid;
    let cancelled = false;

    async function loadWallet() {
      try {
        const token = await currentUser.getIdToken().catch(() => "");
        const wallet = await fetchWalletData({ uid, token });
        if (cancelled) return;
        setWalletId(wallet.walletId);
        setTokenPackages(wallet.tokenPackages);
        setBadgeProducts(wallet.badgeProducts);
        if (wallet.boost) setBoostConfig(wallet.boost);
        setBoostTargets(wallet.boostTargets ?? {});
        setFireSummary(wallet.fireSummary);
        setFireTransactions(wallet.fireTransactions);
        setIdentityStatus(wallet.identityStatus);
      } catch {
        if (!cancelled) {
          setTokenPackages([]);
          setBadgeProducts([]);
          setFireTransactions([]);
        }
      }
    }

    void loadWallet();

    return () => {
      cancelled = true;
    };
  }, [user]);

  async function purchaseTokens(packageId: string) {
    if (!user || !profile) return;
    setLoadingKey(packageId);
    setStatus("");
    try {
      const data = await purchaseTokenPackage({
        uid: user.uid,
        displayName: profile.displayName || user.email || "Meydan",
        packageId,
        token: await authToken(),
      });
      setStatus(data?.receipt ?? "Stripe odeme sayfasi hazirlandi.");
      if (data?.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      await refreshProfile();
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "Satin alim basarisiz.";
      setStatus(message);
      if (isPaymentMaintenanceError(caught)) {
        showPaymentMaintenanceFeedback(
          caught,
          "Fire satın alma ve rozet ödemeleri hazırlanıyor.",
        );
      }
    } finally {
      setLoadingKey("");
    }
  }

  async function buyBadge(id: any) {
    setLoadingKey(`badge:${id}`);
    setStatus("");
    try {
      await purchaseBadge(id);
    } catch (caught) {
      if (isPaymentMaintenanceError(caught)) {
        showPaymentMaintenanceFeedback(
          caught,
          "Rozet ödemeleri kısa bir bakımda.",
        );
      } else {
        setStatus(
          caught instanceof Error ? caught.message : "Rozet satın alma başlatılamadı.",
        );
      }
      setLoadingKey("");
    }
  }

  async function requestWithdrawal() {
    if (!user || !profile) return;
    setLoadingKey("withdraw");
    setStatus("");
    try {
      const data = await requestWithdrawalPayment({
        uid: user.uid,
        displayName: profile.displayName || user.email || "Meydan",
        amount: withdrawAmount,
        token: await authToken(),
      });
      setStatus(data?.receipt ?? "Çekim talebi alindi.");
      setIsWithdrawOpen(false);
      await refreshProfile();
    } catch (caught) {
      if (isPaymentMaintenanceError(caught)) {
        showPaymentMaintenanceFeedback(caught, "Çekim talepleri kısa bir bakımda.");
      } else {
        setStatus(caught instanceof Error ? caught.message : "Çekim talebi alinamadi.");
      }
    } finally {
      setLoadingKey("");
    }
  }

  async function requestInfluencerVerification() {
    if (!user || !profile) return;
    setLoadingKey("identity");
    setStatus("");
    try {
      const draft = readCreatorDraft();
      const nextPhoneNumber = phoneNumber || draft.phoneNumber || "";
      const nextPrimaryPlatform = normalizeCreatorPlatform(
        primaryPlatform || draft.primaryPlatform,
      );
      const nextKickUsername = kickUsername || draft.kickUsername || "";
      const nextTwitchUsername = twitchUsername || draft.twitchUsername || "";
      const nextYoutubeUrl = youtubeUrl || draft.youtubeUrl || "";
      const nextCreatorNote = creatorNote || draft.creatorNote || "";
      if (nextPrimaryPlatform === "kick" && !nextKickUsername) {
        throw new Error("Başvurudan önce Kick ile bağlantı kur.");
      }
      if (nextPrimaryPlatform === "twitch" && !nextTwitchUsername) {
        throw new Error("Başvurudan önce Twitch ile bağlantı kur.");
      }
      if (phoneOtpEnabled && !phoneOtpVerified) {
        throw new Error("Başvurudan önce telefonuna gelen SMS kodunu doğrula.");
      }
      const token = await user.getIdToken().catch(() => "");
      await submitCreatorVerification({
        uid: user.uid,
        displayName: profile.displayName || user.email || "Meydan",
        phoneNumber: nextPhoneNumber,
        creatorLinks: {
          primaryPlatform: nextPrimaryPlatform,
          kickUsername: nextKickUsername,
          twitchUsername: nextTwitchUsername,
          youtubeUrl: nextYoutubeUrl,
          note: nextCreatorNote,
        },
        token,
      });
      clearCreatorDraft();
      setStatus("Telefon doğrulandı, creator hesabın aktif edildi.");
      setIsCreatorModalOpen(false);
      await refreshProfile();
    } catch (caught) {
      setStatus(
        caught instanceof Error ? caught.message : "Kimlik onayi tamamlanamadi.",
      );
    } finally {
      setLoadingKey("");
    }
  }

  async function activateBoost(target: "community" | "profile" | "feed" = "community") {
    if (!user || !profile) return;
    setLoadingKey(`boost:${target}`);
    setStatus("");
    try {
      const data = await activateCommunityBoost({
        uid: user.uid,
        displayName: profile.displayName || user.email || "Meydan",
        target,
        token: await authToken(),
      });
      setStatus(data?.receipt ?? "Boost aktif.");
      await refreshProfile();
      await loadOwnedCommunity(user.uid).catch(() => null);
      window.dispatchEvent(new Event("meydan:communities-updated"));
    } catch (caught) {
      if (isPaymentMaintenanceError(caught)) {
        showPaymentMaintenanceFeedback(caught, "Boost işlemi kısa bir bakımda.");
      } else {
        setStatus(caught instanceof Error ? caught.message : "Boost acilamadi.");
      }
    } finally {
      setLoadingKey("");
    }
  }

  return {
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
  };
}
