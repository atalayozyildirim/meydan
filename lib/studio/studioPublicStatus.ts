import type { PlatformIntegrationStatus } from "../platformApis";

export type StudioConnectionStatus = {
  code: "connected" | "pending" | "no_channel";
  label: string;
  detail: string;
};

export function resolveStudioConnection(
  platformLabel: string,
  handle: string | undefined,
  integration?: Pick<
    PlatformIntegrationStatus,
    "ingestReady" | "live" | "connected" | "subscriptionReady" | "lastError"
  > | null,
): StudioConnectionStatus {
  if (!handle?.trim()) {
    return {
      code: "no_channel",
      label: "Kanal tanımlı değil",
      detail: "Cüzdan sayfasından yayın platformunu ve kanal adını kaydet.",
    };
  }

  if (integration?.ingestReady) {
    if (integration.live?.isLive) {
      return {
        code: "connected",
        label: "Canlı yayında",
        detail: `${platformLabel} kanalın bağlı · ${integration.live.viewerCount} izleyici`,
      };
    }
    return {
      code: "connected",
      label: "Kanal bağlı",
      detail: `${platformLabel} · @${handle.replace(/^@+/, "")} verileri Studio'ya aktarılıyor.`,
    };
  }

  if (integration?.lastError) {
    return {
      code: "pending",
      label: "Bağlantı hatası",
      detail: integration.lastError,
    };
  }

  if (integration?.connected && integration.subscriptionReady === false) {
    return {
      code: "pending",
      label: "Webhook bekleniyor",
      detail: `${platformLabel} hesabı bağlı; sohbet ve çekiliş için event aboneliği henüz aktif değil.`,
    };
  }

  return {
    code: "pending",
    label: "Senkron bekleniyor",
    detail: "İlk yayın veya sohbet olayları geldikçe grafikler dolacak.",
  };
}

/** İstemciye asla env anahtarı veya webhook detayı gönderme. */
export function toPublicPlatformIntegration(integration: PlatformIntegrationStatus) {
  return {
    platformId: integration.platformId,
    label: integration.label,
    ingestReady: integration.ingestReady,
    apiReady: integration.apiReady,
    liveApiReady: integration.liveApiReady,
    connected: integration.connected,
    subscriptionReady: integration.subscriptionReady,
    chatRuntime: integration.chatRuntime,
    lastError: integration.lastError,
    live: integration.live,
  };
}
