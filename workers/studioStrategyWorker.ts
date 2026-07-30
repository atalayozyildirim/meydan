import {
  buildStudioStrategyPrompt,
  normalizeStudioStrategyMarkdown,
  type StudioStrategyRawData,
} from "../lib/studio/studioInsights";

type GenerateMessage = {
  id: string;
  type: "generate";
  payload: {
    model: string;
    fallbackModel?: string;
    dtype?: string;
    data: StudioStrategyRawData;
  };
};

type WorkerProgress = {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
};

let generatorPromise: Promise<unknown> | null = null;
let loadedModel = "";
let loadingModel = "";

const localWasmPath = "/vendor/onnxruntime-web/";
const localModelPath =
  process.env.NEXT_PUBLIC_WEB_AI_LOCAL_MODEL_PATH || "/vendor/models/";

function envFlagEnabled(value: unknown) {
  return /^(1|true|yes|on)$/i.test(String(value ?? "").trim());
}

function preferredDevices() {
  const configured = String(
    process.env.NEXT_PUBLIC_WEB_AI_DEVICE ||
      process.env.NEXT_PUBLIC_WEB_AI_BACKEND ||
      "",
  )
    .toLowerCase()
    .trim();
  const canTryWebGpu =
    configured === "webgpu" ||
    (envFlagEnabled(process.env.NEXT_PUBLIC_WEB_AI_ENABLE_WEBGPU) &&
      typeof navigator !== "undefined" &&
      "gpu" in navigator);
  return canTryWebGpu ? ["webgpu", "wasm"] : ["wasm"];
}

function dtypeForDevice(input: GenerateMessage["payload"], device: string) {
  const configured = input.dtype?.trim();
  if (configured) return configured;
  return device === "webgpu" ? "q4f16" : "q8";
}

function post(type: string, payload: Record<string, unknown>) {
  self.postMessage({ type, ...payload });
}

function readGeneratedText(output: unknown) {
  const first = Array.isArray(output) ? output[0] : output;
  const generated = (first as { generated_text?: unknown })?.generated_text;
  if (Array.isArray(generated)) {
    const last = generated.at(-1) as { content?: string } | undefined;
    return last?.content ?? "";
  }
  return typeof generated === "string" ? generated : "";
}

async function createGenerator(input: GenerateMessage["payload"]) {
  const { pipeline, env } = await import("@huggingface/transformers");
  env.allowRemoteModels = envFlagEnabled(process.env.NEXT_PUBLIC_WEB_AI_ALLOW_REMOTE);
  env.allowLocalModels = true;
  env.localModelPath = localModelPath;
  env.useBrowserCache = true;
  env.useWasmCache = false;
  if (env.backends?.onnx?.wasm) {
    env.backends.onnx.wasm.wasmPaths = localWasmPath;
    env.backends.onnx.wasm.proxy = false;
    env.backends.onnx.wasm.numThreads =
      typeof self.crossOriginIsolated === "boolean" && self.crossOriginIsolated
        ? Math.min(4, Math.max(1, navigator.hardwareConcurrency || 1))
        : 1;
  }

  const modelCandidates = [
    ...new Set([input.model, input.fallbackModel].filter(Boolean) as string[]),
  ];
  let lastError: unknown = null;
  for (const model of modelCandidates) {
    for (const device of preferredDevices()) {
      try {
        loadingModel = model;
        post("loading", { id: "", model, device, status: "model_import" });
        const generator = await pipeline("text-generation", model, {
          dtype: dtypeForDevice(input, device),
          device,
          local_files_only: !env.allowRemoteModels,
          progress_callback: (progress: WorkerProgress) => {
            post("progress", {
              id: "",
              model,
              device,
              status: progress.status ?? "loading",
              file: progress.file,
              progress: progress.progress,
              loaded: progress.loaded,
              total: progress.total,
            });
          },
        } as Record<string, unknown>);
        loadedModel = model;
        loadingModel = "";
        return generator;
      } catch (caught) {
        lastError = caught;
        loadingModel = "";
        post("loading", {
          id: "",
          model,
          device,
          status: `${device}_fallback`,
        });
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Web AI modeli yüklenemedi.");
}

async function getGenerator(input: GenerateMessage["payload"]) {
  if (generatorPromise && (loadedModel || loadingModel)) return generatorPromise;
  generatorPromise = createGenerator(input).catch((error) => {
    generatorPromise = null;
    loadedModel = "";
    loadingModel = "";
    throw error;
  });
  return generatorPromise;
}

self.onmessage = async (event: MessageEvent<GenerateMessage>) => {
  if (event.data?.type !== "generate") return;
  const { id, payload } = event.data;
  try {
    post("loading", { id, model: payload.model, status: "initializing" });
    const generator = (await getGenerator(payload)) as (
      messages: Array<{ role: "system" | "user"; content: string }>,
      options: Record<string, unknown>,
    ) => Promise<unknown>;

    const prompt = buildStudioStrategyPrompt(payload.data);
    post("running", { id, model: loadedModel || payload.model });
    const output = await generator(
      [
        {
          role: "system",
          content:
            "Sen profesyonel bir canlı yayın stratejistisin. Türkçe, net, veri odaklı ve sadece istenen üç başlıkla cevap ver.",
        },
        { role: "user", content: prompt },
      ],
      {
        max_new_tokens: 720,
        do_sample: false,
        temperature: 0.2,
        return_full_text: false,
      },
    );

    post("result", {
      id,
      model: loadedModel || payload.model,
      markdown: normalizeStudioStrategyMarkdown(readGeneratedText(output)),
    });
  } catch (caught) {
    post("error", {
      id,
      error: caught instanceof Error ? caught.message : "Web AI raporu üretilemedi.",
    });
  }
};
