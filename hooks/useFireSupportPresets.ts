"use client";

import { useEffect, useState } from "react";

const fallbackPresets = [5, 10, 25, 50];

export function useFireSupportPresets() {
  const [supportPresets, setSupportPresets] = useState(fallbackPresets);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/fire/options", { cache: "no-store" })
      .then((response) => response.json() as Promise<{ supportPresets?: number[] }>)
      .then((payload) => {
        if (cancelled || !Array.isArray(payload.supportPresets)) return;
        const clean = Array.from(
          new Set(
            payload.supportPresets
              .map((amount) => Math.floor(Number(amount)))
              .filter((amount) => amount > 0 && amount <= 500),
          ),
        ).sort((a, b) => a - b);
        if (clean.length) setSupportPresets(clean);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, []);

  return supportPresets;
}
