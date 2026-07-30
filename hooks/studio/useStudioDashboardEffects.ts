"use client";

import { useEffect, useMemo, useRef } from "react";
import type { StudioStrategyRawData } from "../../lib/studio/studioInsights";
import type {
  StudioQuizSnapshot,
  StudioRealtimeEvent,
  StudioTab,
  WebAiState,
} from "../../util/studio/dashboardTypes";
type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type StudioDashboardEffectsModel = Record<string, any> & {
  setQuiz: StateSetter<StudioQuizSnapshot | null>;
  setSocketStatus: StateSetter<"connected" | "connecting" | "reconnecting">;
  setWebAi: StateSetter<WebAiState>;
  strategyRawData?: StudioStrategyRawData;
  visibleTabs: Array<{ id: StudioTab; label: string }>;
};

function envFlagEnabled(value: unknown) {
  const normalized = String(value ?? "").trim();
  if (!normalized) return true;
  return /^(1|true|yes|on)$/i.test(normalized);
}

export function useStudioDashboardEffects(model: StudioDashboardEffectsModel) {
  const {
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
    setCreatorId,
    setSelectedPlatform,
    setStatus,
    refreshAll,
    refreshProfile,
    overviewTab,
    toolData,
    strategyRawData,
    setWebAi,
    platform,
    scheduleRealtimeRefresh,
    realtimeRefreshTimerRef,
    pendingLinkRefreshRef,
    setSocketStatus,
    setQuiz,
  } = model;
  const webAiWorkerRef = useRef<Worker | null>(null);
  const webAiTimeoutRef = useRef<number | undefined>(undefined);
  const webAiRequestIdRef = useRef("");
  const webAiInputSignature = useMemo(
    () =>
      strategyRawData && toolData
        ? JSON.stringify({
            platform: platform.id,
            strategyRawData,
          })
        : "",
    [platform.id, strategyRawData, toolData],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setCreatorId(params.get("creatorId") ?? "");
    const requestedPlatform = params.get("platform");
    if (requestedPlatform === "kick" || requestedPlatform === "twitch") {
      setSelectedPlatform(requestedPlatform);
    }
    const provider = params.get("provider");
    const login = params.get("login");
    if (params.get("connection") === "connected" && provider) {
      setStatus(
        `${provider === "twitch" ? "Twitch" : "Kick"} bağlantısı kuruldu${login ? `: @${login}` : ""}.`,
      );
      void refreshProfile();
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/broadcaster");
      return;
    }
    if (!canEnterStudio) router.replace("/store");
  }, [authLoading, user, canEnterStudio, router]);

  useEffect(() => {
    if (!canEnterStudio) return;
    if (!visibleTabs.some((item) => item.id === tab)) {
      setTab("quiz");
    }
  }, [canEnterStudio, tab, visibleTabs]);

  useEffect(() => {
    if (!user?.uid) return;
    void user
      .getIdToken()
      .then((token: string) =>
        fetch(`/api/identity-verifications?uid=${encodeURIComponent(user.uid)}`, {
          cache: "no-store",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }),
      )
      .then((r: Response) => r.json())
      .then((p: { request?: { status?: string } | null }) =>
        setIdentityStatus(p?.request?.status ?? ""),
      )
      .catch(() => setIdentityStatus(""));
  }, [user?.uid]);

  useEffect(() => {
    if (!canUseFullStudio || !targetCreatorId) return;
    const timer = window.setInterval(() => {
      void refreshAll().catch(() => null);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [targetCreatorId, canUseFullStudio, canUseCreatorTools, selectedPlatform]);

  useEffect(() => {
    if (!canUseFullStudio || !targetCreatorId) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    let socket: WebSocket | null = null;
    let retryTimer: number | undefined;
    let stopped = false;

    const connect = () => {
      if (stopped) return;
      setSocketStatus((current) =>
        current === "connected" ? "connected" : "connecting",
      );
      socket = new WebSocket(`${protocol}//${window.location.host}/ws?channel=studio`);

      socket.addEventListener("open", () => {
        setSocketStatus("connected");
      });

      socket.addEventListener("message", (event) => {
        const payload = (JSON.parse(String(event.data)) ?? {}) as StudioRealtimeEvent;
        if (
          payload.type === "studio:quiz-event" &&
          payload.creatorId === targetCreatorId &&
          (!payload.platform || payload.platform === platform.id)
        ) {
          setQuiz((current) =>
            payload.quiz
              ? {
                  ...payload.quiz,
                  correctOptionId:
                    payload.quiz.correctOptionId ?? current?.correctOptionId,
                }
              : null,
          );
          return;
        }
        if (
          payload.type !== "studio:stream-event" ||
          payload.creatorId !== targetCreatorId
        )
          return;
        scheduleRealtimeRefresh(Boolean(payload.hasLinks));
      });

      socket.addEventListener("error", () => {
        socket?.close();
      });

      socket.addEventListener("close", () => {
        if (stopped) return;
        setSocketStatus("reconnecting");
        retryTimer = window.setTimeout(connect, 2500);
      });
    };

    connect();

    return () => {
      stopped = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (realtimeRefreshTimerRef.current) {
        window.clearTimeout(realtimeRefreshTimerRef.current);
        realtimeRefreshTimerRef.current = undefined;
      }
      pendingLinkRefreshRef.current = false;
      socket?.close();
    };
  }, [targetCreatorId, canUseFullStudio, selectedPlatform]);

  useEffect(() => {
    if (!canUseFullStudio || overviewTab !== "ai" || !toolData || !strategyRawData) {
      return;
    }
    if (!envFlagEnabled(process.env.NEXT_PUBLIC_WEB_AI_ENABLED)) {
      setWebAi({
        status: "error",
        markdown: "",
        error: "",
        model: "",
        progress: 0,
        detail: "Web AI modeli kapalı",
      });
      return;
    }
    if (typeof Worker === "undefined") {
      setWebAi((current) => ({
        ...current,
        status: "error",
        markdown: "",
        error:
          "Bu tarayıcı yerel AI worker çalıştıramıyor. Model analizi için güncel Chrome/Edge kullan.",
        detail: "Model worker desteklenmiyor",
      }));
      return;
    }

    const modelName =
      process.env.NEXT_PUBLIC_WEB_AI_MODEL || "onnx-community/Qwen3-0.6B-ONNX";
    const fallbackModel = process.env.NEXT_PUBLIC_WEB_AI_FALLBACK_MODEL || "";
    const dtype = process.env.NEXT_PUBLIC_WEB_AI_DTYPE || "";
    const timeoutMs = Math.max(
      15000,
      Number(process.env.NEXT_PUBLIC_WEB_AI_TIMEOUT_MS ?? 90000),
    );
    const requestId = `${Date.now()}:${Math.random().toString(36).slice(2)}`;
    webAiRequestIdRef.current = requestId;
    if (!webAiWorkerRef.current) {
      webAiWorkerRef.current = new Worker(
        new URL("../../workers/studioStrategyWorker.ts", import.meta.url),
        { type: "module" },
      );
    }
    const worker = webAiWorkerRef.current;
    const useDeterministicStudioAnalysis = (
      current: WebAiState,
      detail = "Studio veri analizi aktif",
    ): WebAiState => ({
      ...current,
      status: "ready",
      markdown: "",
      error: "",
      progress: 100,
      detail,
    });
    if (webAiTimeoutRef.current) window.clearTimeout(webAiTimeoutRef.current);
    webAiTimeoutRef.current = window.setTimeout(() => {
      if (webAiRequestIdRef.current === requestId) webAiRequestIdRef.current = "";
      setWebAi((current) =>
        current.status === "loading" || current.status === "running"
          ? useDeterministicStudioAnalysis(
              current,
              "Model gecikti; Studio veri analizi gösteriliyor",
            )
          : current,
      );
    }, timeoutMs);

    setWebAi({
      status: "loading",
      markdown: "",
      error: "",
      model: modelName,
      progress: 0,
      detail: "Yerel AI modeli yukleniyor",
    });

    const handleMessage = (event: MessageEvent) => {
      const payload = (event.data ?? {}) as Record<string, any>;
      if (payload.id && payload.id !== webAiRequestIdRef.current) return;
      if (payload.type === "progress") {
        setWebAi((current) => ({
          ...current,
          status: "loading",
          model: String(payload.model || current.model || modelName),
          progress: Math.round(Number(payload.progress ?? current.progress ?? 0)),
          detail: String(payload.file || payload.status || "Model yukleniyor"),
        }));
        return;
      }
      if (payload.type === "loading") {
        setWebAi((current) => ({
          ...current,
          status: "loading",
          model: String(payload.model || current.model || modelName),
          detail: String(payload.status || "Model hazirlaniyor"),
        }));
        return;
      }
      if (payload.type === "running") {
        setWebAi((current) => ({
          ...current,
          status: "running",
          model: String(payload.model || current.model || modelName),
          detail: "Canli verilerle strateji uretiliyor",
        }));
        return;
      }
      if (payload.type === "result") {
        if (webAiTimeoutRef.current) {
          window.clearTimeout(webAiTimeoutRef.current);
          webAiTimeoutRef.current = undefined;
        }
        setWebAi({
          status: "ready",
          markdown: String(payload.markdown || ""),
          error: "",
          model: String(payload.model || modelName),
          progress: 100,
          detail: "Yerel AI analizi hazir",
        });
        return;
      }
      if (payload.type === "error") {
        if (webAiTimeoutRef.current) {
          window.clearTimeout(webAiTimeoutRef.current);
          webAiTimeoutRef.current = undefined;
        }
        setWebAi((current) => ({
          ...current,
          status: "ready",
          markdown: "",
          error: "",
          progress: 100,
          detail: "Yerel model açılamadı; deterministik Studio analizi aktif",
        }));
      }
    };

    const handleError = () => {
      if (webAiTimeoutRef.current) {
        window.clearTimeout(webAiTimeoutRef.current);
        webAiTimeoutRef.current = undefined;
      }
      setWebAi((current) => ({
        ...current,
        status: "ready",
        markdown: "",
        error: "",
        progress: 100,
        detail: "Model worker açılmadı; Studio veri analizi gösteriliyor",
      }));
    };

    worker.addEventListener("message", handleMessage);
    worker.addEventListener("error", handleError);

    worker.postMessage({
      type: "generate",
      id: requestId,
      payload: {
        model: modelName,
        fallbackModel,
        dtype,
        data: strategyRawData,
      },
    });

    return () => {
      if (webAiTimeoutRef.current) {
        window.clearTimeout(webAiTimeoutRef.current);
        webAiTimeoutRef.current = undefined;
      }
      worker.removeEventListener("message", handleMessage);
      worker.removeEventListener("error", handleError);
    };
  }, [canUseFullStudio, overviewTab, webAiInputSignature]);

  useEffect(() => {
    if (overviewTab === "ai") return;
    setWebAi((current) =>
      current.status === "loading" || current.status === "running"
        ? {
            status: "idle",
            markdown: "",
            error: "",
            model: "",
            progress: 0,
            detail: "",
          }
        : current,
    );
  }, [overviewTab]);

  useEffect(
    () => () => {
      if (webAiTimeoutRef.current) window.clearTimeout(webAiTimeoutRef.current);
      webAiWorkerRef.current?.terminate();
      webAiWorkerRef.current = null;
    },
    [],
  );
}
