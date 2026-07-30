"use client";

import { useEffect, useState } from "react";
import type { OverlayEvent } from "../../src/modules/overlay/overlay.types";

export function ObsOverlayClient({ creatorSlug }: { creatorSlug: string }) {
  const [events, setEvents] = useState<OverlayEvent[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const response = await fetch(`/api/overlay/${creatorSlug}/events`, {
        cache: "no-store",
      }).catch(() => null);
      const payload = (await response?.json().catch(() => null)) as {
        events?: OverlayEvent[];
      } | null;
      if (!cancelled) setEvents(payload?.events ?? []);
    }
    void load();
    const timer = window.setInterval(load, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [creatorSlug]);

  const event = events[0];
  return (
    <main className="obs-overlay-root">
      {event && <div className="obs-overlay-event">{event.text}</div>}
    </main>
  );
}
