"use client";

import { Search, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GifItem } from "../../util/scripts/gifCatalog";

type GifPayload = {
  gifs?: GifItem[];
  provider?: string;
  nextCursor?: string | null;
  hasMore?: boolean;
  error?: string;
};

type GifCategory = {
  id: string;
  label: string;
  query: string;
};

const GIF_CATEGORIES: GifCategory[] = [
  { id: "trend", label: "Trend", query: "" },
  { id: "reaction", label: "Tepki", query: "reaction" },
  { id: "laugh", label: "Laugh", query: "laugh" },
  { id: "love", label: "Kalp", query: "love" },
  { id: "wow", label: "Wow", query: "wow" },
  { id: "dance", label: "Dans", query: "dance" },
  { id: "applause", label: "Applause", query: "applause" },
  { id: "sad", label: "Sad", query: "sad" },
  { id: "angry", label: "Sinir", query: "angry" },
  { id: "gaming", label: "Oyun", query: "gaming" },
  { id: "anime", label: "Anime", query: "anime" },
];

function mergeGifs(current: GifItem[], incoming: GifItem[]) {
  const seen = new Set(current.map((item) => item.url || item.id));
  const merged = [...current];
  for (const gif of incoming) {
    const key = gif.url || gif.id;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(gif);
  }
  return merged;
}

export default function GifPickerModal({
  open,
  selectedUrl,
  title = "Choose GIF",
  onClose,
  onSelect,
}: {
  open: boolean;
  selectedUrl?: string;
  title?: string;
  onClose: () => void;
  onSelect: (gif: GifItem) => void;
}) {
  const [activeCategory, setActiveCategory] = useState(GIF_CATEGORIES[0].id);
  const [searchQuery, setSearchQuery] = useState("");
  const [gifs, setGifs] = useState<GifItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [provider, setProvider] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);
  const requestIdRef = useRef(0);

  const activeQuery = useMemo(() => {
    const category = GIF_CATEGORIES.find((item) => item.id === activeCategory);
    return searchQuery.trim() || category?.query || "";
  }, [activeCategory, searchQuery]);

  const loadPage = useCallback(
    async (cursor?: string | null, mode: "reset" | "append" = "reset") => {
      if (!open) return;
      const requestId = ++requestIdRef.current;
      setError("");
      if (mode === "reset") {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const params = new URLSearchParams({
          query: activeQuery,
          limit: "50",
        });
        if (cursor) params.set("cursor", cursor);
        const response = await fetch(`/api/gifs?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => null)) as GifPayload | null;
        if (!response.ok) throw new Error(data?.error ?? "GIF search failed.");
        if (requestId !== requestIdRef.current) return;
        const nextGifs = data?.gifs ?? [];
        setProvider(data?.provider ?? "");
        setNextCursor(data?.nextCursor ?? null);
        setGifs((current) =>
          mode === "reset" ? nextGifs : mergeGifs(current, nextGifs),
        );
      } catch (caught) {
        if (requestId === requestIdRef.current) {
          setError(
            caught instanceof Error ? caught.message : "GIF search failed.",
          );
        }
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [activeQuery, open],
  );

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    void loadPage(null, "reset");
  }, [loadPage, open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, open]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="gif-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="gif-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="gif-modal-head">
          <div>
            <h2>{title}</h2>
            <span>{provider ? provider.toUpperCase() : "GIF"}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">
            <X aria-hidden="true" />
          </button>
        </header>

        <label className="gif-modal-search">
          <Search aria-hidden="true" />
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            maxLength={80}
            autoFocus
            placeholder="GIF ara"
          />
        </label>

        <div className="gif-modal-categories" aria-label="GIF kategorileri">
          {GIF_CATEGORIES.map((category) => (
            <button
              className={activeCategory === category.id && !searchQuery ? "active" : ""}
              type="button"
              key={category.id}
              onClick={() => {
                setActiveCategory(category.id);
                setSearchQuery("");
              }}
            >
              {category.label}
            </button>
          ))}
        </div>

        <div
          className="gif-modal-grid"
          onScroll={(event) => {
            const element = event.currentTarget;
            const nearBottom =
              element.scrollHeight - element.scrollTop - element.clientHeight < 360;
            if (nearBottom && nextCursor && !loading && !loadingMore) {
              void loadPage(nextCursor, "append");
            }
          }}
        >
          {gifs.map((gif) => (
            <button
              className={selectedUrl === gif.url ? "selected" : ""}
              type="button"
              key={`${gif.id}:${gif.url}`}
              onClick={() => {
                onSelect(gif);
                onClose();
              }}
              aria-label={`${gif.label} Choose GIF`}
            >
              <img src={gif.url} alt="" loading="lazy" />
              <span>{gif.label}</span>
            </button>
          ))}
          {loading && <p className="gif-modal-status">GIFs are loading.</p>}
          {!loading && error && <p className="gif-modal-status error">{error}</p>}
          {!loading && !error && gifs.length === 0 && (
            <p className="gif-modal-status">No GIFs found for this search.</p>
          )}
          {loadingMore && <p className="gif-modal-status">Loading more.</p>}
          {nextCursor && !loading && !loadingMore && (
            <button
              className="gif-modal-more"
              type="button"
              onClick={() => void loadPage(nextCursor, "append")}
            >
              Daha fazla
            </button>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
