"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type LinkPreview = {
  url: string;
  host?: string;
  title?: string;
  description?: string;
  image?: string;
};

const URL_RE = /https?:\/\/[^\s<>"')]+/gi;

export function extractPreviewUrls(text?: string) {
  return Array.from(new Set((text?.match(URL_RE) ?? []).slice(0, 2)));
}

export default function LinkPreviewCard({ url }: { url: string }) {
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const safeUrl = useMemo(() => {
    try {
      return new URL(url).toString();
    } catch {
      return "";
    }
  }, [url]);

  useEffect(() => {
    if (!safeUrl) return;
    let cancelled = false;
    fetch(`/api/link-preview?url=${encodeURIComponent(safeUrl)}`, {
      cache: "force-cache",
    })
      .then((response) => response.json() as Promise<LinkPreview>)
      .then((data) => {
        if (!cancelled) setPreview(data?.url ? data : { url: safeUrl });
      })
      .catch(() => {
        if (!cancelled) setPreview({ url: safeUrl });
      });
    return () => {
      cancelled = true;
    };
  }, [safeUrl]);

  if (!safeUrl) return null;
  const display = preview ?? { url: safeUrl, title: new URL(safeUrl).hostname };
  return (
    <a className="link-preview-card" href={safeUrl} target="_blank" rel="noreferrer">
      {display.image && <img src={display.image} alt="" loading="lazy" />}
      <span>
        <small>{display.host || new URL(safeUrl).hostname}</small>
        <strong>{display.title || safeUrl}</strong>
        {display.description && <em>{display.description}</em>}
      </span>
      <ExternalLink aria-hidden="true" />
    </a>
  );
}
