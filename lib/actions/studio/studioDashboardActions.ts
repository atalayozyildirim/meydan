"use client";

import { uploadImageAsset } from "../../client/clientUploads";
import { readApiError, toStudioUserMessage } from "../../studio/studioErrors";
import type {
  LiveLinkItem,
  StudioModerator,
  StudioQuizSnapshot,
} from "../../../util/studio/dashboardTypes";
import {
  COMMUNITY_NAME_MAX_LENGTH,
  linksPopoutHref,
  PLATFORM_LOGIN_INTENT_KEY,
  platformChannelTitle,
  readLocalLinks,
  writeLocalLinks,
} from "../../../util/studio/dashboardUtils";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type StudioDashboardActionModel = Record<string, any> & {
  links: LiveLinkItem[];
  setLinks: StateSetter<LiveLinkItem[]>;
  setQuiz: StateSetter<StudioQuizSnapshot | null>;
  setQuizOptions: StateSetter<string[]>;
  setQuizCorrectIndex: StateSetter<number>;
  moderators: StudioModerator[];
};

type StudioQuizMutationPayload = {
  quiz?: StudioQuizSnapshot | null;
  queuedCount?: number;
  queuedQuestions?: string[];
};

export function createStudioDashboardActions(model: StudioDashboardActionModel) {
  const {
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
  } = model;

  async function reviewLink(
    item: LiveLinkItem,
    patch: { status?: LiveLinkItem["status"]; pinned?: boolean },
  ) {
    setBusyId(item.id);
    setStatus("");
    try {
      const nextLinks = readLocalLinks(targetCreatorId, platform.id).map((current) =>
        current.id === item.id
          ? { ...current, ...patch, updatedAt: new Date().toISOString() }
          : current,
      );
      writeLocalLinks(targetCreatorId, platform.id, nextLinks);
      setLinks(readLocalLinks(targetCreatorId, platform.id));
    } catch (caught) {
      setStatus(toStudioUserMessage(caught, "Link işlemi tamamlanamadı."));
    } finally {
      setBusyId("");
    }
  }

  async function deleteLink(item: LiveLinkItem) {
    setBusyId(item.id);
    setStatus("");
    try {
      const nextLinks = readLocalLinks(targetCreatorId, platform.id).filter(
        (current) => current.id !== item.id,
      );
      writeLocalLinks(targetCreatorId, platform.id, nextLinks);
      setLinks(readLocalLinks(targetCreatorId, platform.id));
    } catch (caught) {
      setStatus(toStudioUserMessage(caught, "Link silinemedi."));
    } finally {
      setBusyId("");
    }
  }

  function openLinksPopout() {
    const href = linksPopoutHref(
      targetCreatorId,
      platform.id,
      platformChannelTitle(platform.label, streamHandle),
    );
    const width = 520;
    const height = 760;
    const left = Math.max(0, window.screenX + window.outerWidth - width - 24);
    const top = Math.max(0, window.screenY + 64);
    const popup = window.open(
      href,
      "meydanStudioLinksPopout",
      [
        `width=${width}`,
        `height=${height}`,
        `left=${left}`,
        `top=${top}`,
        "popup=yes",
        "toolbar=no",
        "location=no",
        "status=no",
        "menubar=no",
        "resizable=yes",
        "scrollbars=yes",
      ].join(","),
    );
    if (!popup) {
      window.open(
        href,
        "meydanStudioLinksPopout",
        `width=${width},height=${height},resizable=yes,scrollbars=yes,popup=yes`,
      );
      return;
    }
    popup.focus();
  }

  async function startProviderConnection(provider: "kick" | "twitch") {
    setStatus("");
    if (!user) {
      window.localStorage.setItem(PLATFORM_LOGIN_INTENT_KEY, provider);
      const next = `/broadcaster?platform=${provider}`;
      router.push(`/login?oauthProvider=${provider}&next=${encodeURIComponent(next)}`);
      return;
    }
    const token = await user.getIdToken().catch(() => "");
    if (!token) {
      setStatus("Oturum doğrulanamadı. Tekrar giriş yap.");
      return;
    }
    const returnTo = `/broadcaster?platform=${provider}`;
    window.location.href = `/api/platform-connections/${provider}/start?uid=${encodeURIComponent(
      user.uid,
    )}&token=${encodeURIComponent(token)}&returnTo=${encodeURIComponent(returnTo)}`;
  }

  function clearCommunityAvatar() {
    if (communityAvatarPreview) {
      URL.revokeObjectURL(communityAvatarPreview);
    }
    setCommunityAvatarFile(null);
    setCommunityAvatarPreview("");
    if (communityAvatarInputRef.current) {
      communityAvatarInputRef.current.value = "";
    }
  }

  function closeCommunityModal() {
    if (communityBusy) return;
    setCommunityModalOpen(false);
    setCommunityError("");
    clearCommunityAvatar();
  }

  function selectCommunityAvatar(file?: File) {
    if (!file) return;
    if (communityAvatarPreview) {
      URL.revokeObjectURL(communityAvatarPreview);
    }
    setCommunityAvatarFile(file);
    setCommunityAvatarPreview(URL.createObjectURL(file));
  }

  async function createCommunity() {
    if (!user || !canUseCreatorTools) return;
    const name = communityName.trim();
    if (name.length < 3) {
      setCommunityError("Topluluk adı en az 3 karakter olmalı.");
      return;
    }
    if (name.length > COMMUNITY_NAME_MAX_LENGTH) {
      setCommunityError(
        `Topluluk adı en fazla ${COMMUNITY_NAME_MAX_LENGTH} karakter olabilir.`,
      );
      return;
    }

    setCommunityBusy(true);
    setCommunityError("");
    try {
      const avatarUrl = communityAvatarFile
        ? (await uploadImageAsset(communityAvatarFile, "community")).url
        : "";
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/communities", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          creatorId: targetCreatorId,
          name,
          description: communityDescription.trim(),
          avatarUrl: avatarUrl || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        community?: { name?: string };
        error?: string;
      } | null;
      if (!response.ok || !payload?.community) {
        throw new Error(payload?.error ?? "Topluluk oluşturulamadı.");
      }
      setCommunityModalOpen(false);
      setCommunityName("");
      setCommunityDescription("");
      clearCommunityAvatar();
      setStatus(
        `${payload.community.name || name} topluluğu oluşturuldu. Katılan üyelere bu isimde rozet verilecek.`,
      );
      setFeedbackModal({
        title: "Topluluk oluşturuldu",
        message: `${payload.community.name || name} topluluğu hazır. Katılan üyelere bu isimde rozet verilecek.`,
        tone: "success",
      });
      void refreshProfile();
      window.dispatchEvent(new Event("meydan:communities-updated"));
    } catch (error) {
      setCommunityError(toStudioUserMessage(error, "Topluluk oluşturulamadı."));
    } finally {
      setCommunityBusy(false);
    }
  }

  async function addModerator() {
    const moderatorTarget = moderatorPreview?.uid || moderatorInput.trim();
    if (!moderatorTarget || !user) return;
    setModeratorBusy("add");
    setStatus("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/studio-moderators", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          creatorId: targetCreatorId,
          moderator: moderatorTarget,
        }),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "Moderatör eklenemedi."));
      setModeratorInput("");
      setModeratorPreview(null);
      setModeratorPreviewStatus("");
      await loadModerators();
    } catch (error) {
      setStatus(toStudioUserMessage(error, "Moderatör eklenemedi."));
    } finally {
      setModeratorBusy("");
    }
  }

  async function removeModerator(uid: string) {
    if (!uid || !user) return;
    setModeratorBusy(uid);
    setStatus("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/studio-moderators", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ creatorId: targetCreatorId, uid }),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "Moderatör kaldırılamadı."));
      await loadModerators();
    } catch (error) {
      setStatus(toStudioUserMessage(error, "Moderatör kaldırılamadı."));
    } finally {
      setModeratorBusy("");
    }
  }

  function setQuizOption(index: number, value: string) {
    setQuizOptions((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? value : item)),
    );
  }

  function addQuizOption() {
    setQuizOptions((current) => (current.length >= 6 ? current : [...current, ""]));
  }

  function removeQuizOption(index: number) {
    setQuizOptions((current) => {
      if (current.length <= 2) return current;
      const next = current.filter((_item, itemIndex) => itemIndex !== index);
      setQuizCorrectIndex((currentCorrect) => {
        if (currentCorrect === index) return 0;
        if (currentCorrect > index) return currentCorrect - 1;
        return Math.min(currentCorrect, next.length - 1);
      });
      return next;
    });
  }

  function resetQuizForm() {
    setQuizQuestion("");
    setQuizOptions(["", ""]);
    setQuizCorrectIndex(0);
  }

  function buildQuizPayload() {
    return {
      creatorId: targetCreatorId,
      platform: platform.id,
      question: quizQuestion,
      options: quizOptions,
      correctOptionId: String(quizCorrectIndex + 1),
      durationSeconds: quizDurationSeconds,
    };
  }

  function formatQueuedQuizLabel(payload: StudioQuizMutationPayload, fallback: string) {
    const queuedQuestions = Array.isArray(payload.queuedQuestions)
      ? payload.queuedQuestions.filter(Boolean)
      : [];
    const queuedCount = Number(payload.queuedCount ?? queuedQuestions.length);
    if (queuedCount <= 0) return "";
    if (queuedQuestions.length <= 1) return queuedQuestions[0] || fallback;
    const visible = queuedQuestions.slice(0, 2).join(" · ");
    const hidden = Math.max(0, queuedCount - 2);
    return hidden ? `${visible} +${hidden} soru` : visible;
  }

  function redactPublicQuizSnapshot(snapshot: StudioQuizSnapshot) {
    if (snapshot.status === "closed") return snapshot;
    return {
      ...snapshot,
      correctOptionId: undefined,
      leaderboard: snapshot.leaderboard?.map(
        ({ correct: _correct, score: _score, ...item }) => item,
      ),
      lastVote: snapshot.lastVote
        ? {
            viewerName: snapshot.lastVote.viewerName,
            optionId: snapshot.lastVote.optionId,
            votedAt: snapshot.lastVote.votedAt,
          }
        : undefined,
    };
  }

  async function createQuizFromForm() {
    if (!user) return;
    setQuizBusy("create");
    setQuizError("");
    const quizWindow = window.open(
      "about:blank",
      "meydanStudioQuizLive",
      "width=1180,height=780,resizable=yes,scrollbars=yes,popup=yes",
    );
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/studio-quiz", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(buildQuizPayload()),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "Quiz başlatılamadı."));
      const payload = (await response.json()) as { quiz?: StudioQuizSnapshot };
      setQuiz((current) =>
        payload.quiz
          ? {
              ...payload.quiz,
              correctOptionId: payload.quiz.correctOptionId ?? current?.correctOptionId,
            }
          : null,
      );
      if (payload.quiz?.publicPath) {
        try {
          window.localStorage.setItem(
            `meydan:studio-quiz:${payload.quiz.id}`,
            JSON.stringify(redactPublicQuizSnapshot(payload.quiz)),
          );
        } catch {
          // Public link DB'den de çözülebilir; localStorage sadece ilk popup açılışı için hızlandırıcı.
        }
        if (quizWindow && !quizWindow.closed) {
          quizWindow.location.href = payload.quiz.publicPath;
          quizWindow.focus();
        } else {
          window.open(payload.quiz.publicPath, "_blank", "noopener,noreferrer");
        }
      }
      setQueuedQuizLabel("");
      resetQuizForm();
    } catch (error) {
      quizWindow?.close();
      setQuizError(toStudioUserMessage(error, "Quiz başlatılamadı."));
    } finally {
      setQuizBusy("");
    }
  }

  async function queueNextQuiz() {
    if (!user) return;
    setQuizBusy("queue");
    setQuizError("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/studio-quiz", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ...buildQuizPayload(), queueOnly: true }),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "Sıradaki soru hazırlanamadı."));
      const payload = (await response.json()) as StudioQuizMutationPayload;
      setQuiz((current) =>
        payload.quiz
          ? {
              ...payload.quiz,
              correctOptionId: payload.quiz.correctOptionId ?? current?.correctOptionId,
            }
          : current,
      );
      setQueuedQuizLabel(formatQueuedQuizLabel(payload, quizQuestion.trim()));
      resetQuizForm();
    } catch (error) {
      setQuizError(toStudioUserMessage(error, "Sıradaki soru hazırlanamadı."));
    } finally {
      setQuizBusy("");
    }
  }

  async function updateQuizAction(action: "close" | "clear" | "advance") {
    if (!user) return;
    setQuizBusy(action);
    setQuizError("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/studio-quiz", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ...buildQuizPayload(), action }),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "Quiz işlemi tamamlanamadı."));
      const payload = (await response.json()) as StudioQuizMutationPayload;
      setQuiz((current) =>
        payload.quiz
          ? {
              ...payload.quiz,
              correctOptionId: payload.quiz.correctOptionId ?? current?.correctOptionId,
            }
          : null,
      );
      if (action === "advance") {
        setQueuedQuizLabel(formatQueuedQuizLabel(payload, ""));
        resetQuizForm();
      }
      if (action === "clear") setQueuedQuizLabel("");
    } catch (error) {
      setQuizError(toStudioUserMessage(error, "Quiz işlemi tamamlanamadı."));
    } finally {
      setQuizBusy("");
    }
  }

  return {
    reviewLink,
    deleteLink,
    openLinksPopout,
    startProviderConnection,
    clearCommunityAvatar,
    closeCommunityModal,
    selectCommunityAvatar,
    createCommunity,
    addModerator,
    removeModerator,
    setQuizOption,
    addQuizOption,
    removeQuizOption,
    resetQuizForm,
    buildQuizPayload,
    redactPublicQuizSnapshot,
    createQuizFromForm,
    queueNextQuiz,
    updateQuizAction,
  };
}
