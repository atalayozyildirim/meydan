"use client";

import { sendGAEvent } from "@next/third-parties/google";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

function GoogleAnalyticsRouteEventsInner({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!gaId) return;
    const query = searchParams.toString();
    const pagePath = query ? `${pathname}?${query}` : pathname;

    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }

    sendGAEvent("config", gaId, {
      page_path: pagePath,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [gaId, pathname, searchParams]);

  return null;
}

export default function GoogleAnalyticsTracker({ gaId }: { gaId: string }) {
  if (!gaId) return null;

  return (
    <Suspense fallback={null}>
      <GoogleAnalyticsRouteEventsInner gaId={gaId} />
    </Suspense>
  );
}
