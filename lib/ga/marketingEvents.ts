"use client";

import { sendGAEvent } from "@next/third-parties/google";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

type MarketingEventParams = Record<string, string | number | boolean | undefined>;

const googleAdsId = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
const googleAdsConversionLabel = process.env.NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_LABEL;

export function trackMarketingEvent(
  eventName: string,
  params: MarketingEventParams = {},
) {
  if (typeof window === "undefined") return;

  try {
    sendGAEvent("event", eventName, params);
  } catch {
    // Analytics blockers should never break product flows.
  }

  try {
    if (window.fbq) {
      window.fbq("trackCustom", eventName, params);
    }
  } catch {
    // Best effort only.
  }
}

export function trackGoogleAdsConversion(params: MarketingEventParams = {}) {
  if (!googleAdsId || !googleAdsConversionLabel) return;

  try {
    sendGAEvent("event", "conversion", {
      send_to: `${googleAdsId}/${googleAdsConversionLabel}`,
      ...params,
    });
  } catch {
    // Best effort only.
  }
}
