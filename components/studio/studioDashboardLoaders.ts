"use client";

import { useEffect } from "react";
import { readApiError, toStudioUserMessage } from "../../lib/studio/studioErrors";
import type {
  CreatorToolData,
  StudioCreatorPreview,
  StudioModerator,
  StudioQuizSnapshot,
} from "../../util/studio/dashboardTypes";
import {
  extractLocalLinks,
  readLocalLinks,
  STUDIO_REALTIME_REFRESH_MS,
} from "../../util/studio/dashboardUtils";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type StudioDashboardFactoryModel = Record<string, any> & {
  setQuiz: StateSetter<StudioQuizSnapshot | null>;
  setRealtimeTick: StateSetter<number>;
};

export function createStudioDashboardLoaders(model: StudioDashboardFactoryModel) {
  const {
    canManageStudioModerators,
    canUseCreatorTools,
    canUseFullStudio,
    canUseQuiz,
    creatorToolsInFlightRef,
    lastRealtimeRefreshAtRef,
    moderatorInput,
    pendingLinkRefreshRef,
    platform,
    realtimeRefreshTimerRef,
    selectedPlatform,
    setCreatorToolError,
    setIsLoading,
    setLinks,
    setModeratorCreator,
    setModeratorPreview,
    setModeratorPreviewStatus,
    setModerators,
    setModeratorsCanManage,
    setQuiz,
    setQuizError,
    setRealtimeTick,
    setStatus,
    setToolData,
    settingsOpen,
    targetCreatorId,
    user,
  } = model;

  async function loadLinks() {
    if (!canUseCreatorTools || !targetCreatorId) return;
    setIsLoading(true);
    setStatus("");
    try {
      setLinks(readLocalLinks(targetCreatorId, platform.id));
    } catch (caught) {
      setStatus(toStudioUserMessage(caught, "Links cannot be shown right now."));
    } finally {
      setIsLoading(false);
    }
  }

  async function loadCreatorTools() {
    if (!canUseFullStudio || !targetCreatorId) return;
    if (creatorToolsInFlightRef.current) return;
    creatorToolsInFlightRef.current = true;
    try {
      setCreatorToolError("");
      const params = new URLSearchParams({
        uid: targetCreatorId,
        realtime: "1",
      });
      if (selectedPlatform) params.set("platform", selectedPlatform);
      const token = await user?.getIdToken().catch(() => "");
      const response = await fetch(`/api/creator?${params.toString()}`, {
        cache: "no-store",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "Stream data could not be loaded."));
      const payload = (await response.json()) as CreatorToolData;
      setToolData(payload);
      const payloadPlatformId = payload.streamAnalytics?.platform?.id || platform.id;
      const nextLinks = extractLocalLinks(
        targetCreatorId,
        payloadPlatformId,
        payload.kickChat ?? [],
      );
      setLinks(nextLinks);
    } catch (error) {
      setCreatorToolError(toStudioUserMessage(error, "Stream data could not be loaded."));
    } finally {
      creatorToolsInFlightRef.current = false;
    }
  }

  async function loadModerators() {
    if (!targetCreatorId || !user) return;
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch(
        `/api/studio-moderators?creatorId=${encodeURIComponent(targetCreatorId)}`,
        {
          cache: "no-store",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );
      if (!response.ok) throw new Error(await readApiError(response, ""));
      const payload = (await response.json()) as {
        moderators?: StudioModerator[];
        canManage?: boolean;
        creator?: StudioCreatorPreview | null;
      };
      setModerators(payload.moderators ?? []);
      setModeratorsCanManage(Boolean(payload.canManage));
      setModeratorCreator(payload.creator ?? null);
    } catch {
      setModerators([]);
      setModeratorsCanManage(false);
      setModeratorCreator(null);
    }
  }

  async function loadQuiz() {
    if (!targetCreatorId || !user) return;
    try {
      const token = await user.getIdToken().catch(() => "");
      const params = new URLSearchParams({
        creatorId: targetCreatorId,
        platform: platform.id,
      });
      const response = await fetch(`/api/studio-quiz?${params.toString()}`, {
        cache: "no-store",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) throw new Error(await readApiError(response, ""));
      const payload = (await response.json()) as {
        quiz?: StudioQuizSnapshot | null;
      };
      setQuiz((current) =>
        payload.quiz
          ? {
              ...payload.quiz,
              correctOptionId: payload.quiz.correctOptionId ?? current?.correctOptionId,
            }
          : null,
      );
    } catch (error) {
      setQuizError(toStudioUserMessage(error, "Quiz data could not be loaded."));
    }
  }

  async function refreshAll() {
    const tasks: Array<Promise<unknown>> = [];
    if (canUseFullStudio) {
      tasks.push(loadLinks(), loadCreatorTools());
    }
    if (canUseCreatorTools) {
      tasks.push(loadQuiz());
    }
    await Promise.all(tasks);
  }

  function scheduleRealtimeRefresh(hasLinks = false) {
    if (!canUseFullStudio) return;
    if (hasLinks && canUseCreatorTools) pendingLinkRefreshRef.current = true;
    if (realtimeRefreshTimerRef.current) return;

    const elapsed = Date.now() - lastRealtimeRefreshAtRef.current;
    const delay = Math.max(0, STUDIO_REALTIME_REFRESH_MS - elapsed);
    realtimeRefreshTimerRef.current = window.setTimeout(() => {
      realtimeRefreshTimerRef.current = undefined;
      lastRealtimeRefreshAtRef.current = Date.now();
      setRealtimeTick((value) => value + 1);
      void loadCreatorTools().catch(() => null);
      if (pendingLinkRefreshRef.current) {
        pendingLinkRefreshRef.current = false;
        void loadLinks().catch(() => null);
      }
    }, delay);
  }

  useEffect(() => {
    if (!canUseFullStudio) return;
    void refreshAll();
  }, [
    targetCreatorId,
    user?.uid,
    canUseQuiz,
    canUseFullStudio,
    canUseCreatorTools,
    selectedPlatform,
  ]);

  useEffect(() => {
    if (!canUseCreatorTools || !targetCreatorId) return;
    void loadModerators();
  }, [targetCreatorId, user?.uid, canUseCreatorTools]);

  useEffect(() => {
    if (!settingsOpen || !canManageStudioModerators || !targetCreatorId || !user) {
      setModeratorPreview(null);
      setModeratorPreviewStatus("");
      return;
    }

    const lookup = moderatorInput.trim();
    if (!lookup) {
      setModeratorPreview(null);
      setModeratorPreviewStatus("");
      return;
    }

    let cancelled = false;
    setModeratorPreview(null);
    setModeratorPreviewStatus("Searching user...");

    const timer = window.setTimeout(async () => {
      try {
        const token = await user.getIdToken().catch(() => "");
        const params = new URLSearchParams({
          creatorId: targetCreatorId,
          lookup,
        });
        const response = await fetch(`/api/studio-moderators?${params.toString()}`, {
          cache: "no-store",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!response.ok) {
          throw new Error(await readApiError(response, "User not found."));
        }
        const payload = (await response.json()) as {
          candidate?: StudioModerator | null;
        };
        if (cancelled) return;
        setModeratorPreview(payload.candidate ?? null);
        setModeratorPreviewStatus(payload.candidate ? "" : "User not found.");
      } catch (error) {
        if (cancelled) return;
        setModeratorPreview(null);
        setModeratorPreviewStatus(toStudioUserMessage(error, "User not found."));
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [settingsOpen, canManageStudioModerators, targetCreatorId, moderatorInput, user]);

  return {
    loadLinks,
    loadCreatorTools,
    loadModerators,
    loadQuiz,
    refreshAll,
    scheduleRealtimeRefresh,
  };
}
