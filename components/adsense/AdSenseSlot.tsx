"use client";

import { useEffect } from "react";

const DEFAULT_ADSENSE_CLIENT = "";

// :)
declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export default function AdSenseSlot({
  className = "",
  placement = "feed",
}: {
  className?: string;
  placement?: "feed" | "feedTop" | "detail";
}) {
  const client =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT || DEFAULT_ADSENSE_CLIENT;
  const rawSlot =
    placement === "feedTop"
      ? process.env.NEXT_PUBLIC_ADSENSE_FEED_TOP_SLOT ||
        process.env.NEXT_PUBLIC_ADSENSE_FEED_SLOT
      : placement === "detail"
        ? process.env.NEXT_PUBLIC_ADSENSE_DETAIL_SLOT ||
          process.env.NEXT_PUBLIC_ADSENSE_FEED_SLOT
        : process.env.NEXT_PUBLIC_ADSENSE_FEED_SLOT;
  const slot = rawSlot && !/^0+$/.test(rawSlot) ? rawSlot : "";
  const hasAdSense = Boolean(client && slot);

  useEffect(() => {
    if (!hasAdSense) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ad blockers or local dev can block AdSense; the sponsor fallback keeps layout stable.
    }
  }, [hasAdSense]);

  if (!hasAdSense) {
    return (
      <div
        className={`ad-card ad-card-empty ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <article
      className={`ad-card adsense-card adsense-card-${placement} ${className}`}
    >
      <div className="ad-label">Sponsorlu</div>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </article>
  );
}
