"use client";

import { ExternalLink, Link2, Pin, RefreshCw, Wifi } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ProtectedRoute from "../../../components/ProtectedRoute";

type LiveLinkItem = {
  id: string;
  creatorId: string;
  viewerName?: string;
  message?: string;
  url: string;
  domain?: string;
  title?: string;
  status?: "pending" | "approved" | "hidden";
  pinned?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

function linkStorageKey(creatorId: string, platformId: string) {
  return `meydan:studio-links:${creatorId || "default"}:${platformId || "kick"}`;
}

function readLinks(creatorId: string, platformId: string) {
  if (typeof window === "undefined") return [] as LiveLinkItem[];
  try {
    const payload = JSON.parse(
      window.localStorage.getItem(linkStorageKey(creatorId, platformId)) || "[]",
    ) as LiveLinkItem[];
    return Array.isArray(payload) ? payload : [];
  } catch {
    return [];
  }
}

function getHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function isSafeHttpUrl(url: string) {
  try {
    return ["http:", "https:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function StudioLinksPopoutPage() {
  const [links, setLinks] = useState<LiveLinkItem[]>([]);
  const [params, setParams] = useState({
    creatorId: "default",
    platform: "kick",
    title: "Studio linkleri",
  });
  const [clock, setClock] = useState(() => Date.now());

  function refreshLinks(nextParams = params) {
    setLinks(readLinks(nextParams.creatorId, nextParams.platform));
    setClock(Date.now());
  }

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const nextParams = {
      creatorId: search.get("creatorId") || "default",
      platform: search.get("platform") || "kick",
      title: search.get("title") || "Studio linkleri",
    };
    setParams(nextParams);
    refreshLinks(nextParams);

    const timer = window.setInterval(() => refreshLinks(nextParams), 1800);
    const onStorage = (event: StorageEvent) => {
      if (event.key === linkStorageKey(nextParams.creatorId, nextParams.platform)) {
        refreshLinks(nextParams);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const visibleLinks = useMemo(
    () =>
      [...links]
        .filter((item) => item.status !== "hidden" && isSafeHttpUrl(item.url))
        .sort((first, second) => {
          if (first.pinned !== second.pinned) return first.pinned ? -1 : 1;
          return (
            new Date(second.createdAt ?? 0).getTime() -
            new Date(first.createdAt ?? 0).getTime()
          );
        }),
    [links],
  );

  return (
    <ProtectedRoute requireAuth>
      <main className="studio-link-popout">
        <header className="studio-link-popout-head">
          <div>
            <p className="eyebrow">{params.platform} chat linkleri</p>
            <h1>{params.title}</h1>
          </div>
          <div className="studio-link-popout-state">
            <span>
              <Wifi aria-hidden="true" />
              {visibleLinks.length} link
            </span>
            <button type="button" onClick={() => refreshLinks()}>
              <RefreshCw aria-hidden="true" />
              Yenile
            </button>
          </div>
        </header>

        <section className="studio-link-popout-list" aria-live="polite">
          {visibleLinks.map((item) => {
            const host = item.domain || getHost(item.url);
            const title = item.title || item.url.replace(/^https?:\/\//, "");
            return (
              <article className="studio-link-popout-card" key={item.id}>
                <div className="studio-link-popout-icon">
                  {item.pinned ? (
                    <Pin aria-hidden="true" />
                  ) : (
                    <Link2 aria-hidden="true" />
                  )}
                </div>
                <div>
                  <div className="studio-link-popout-meta">
                    <span>{host}</span>
                    <span>{item.viewerName || "İzleyici"}</span>
                    <span>{formatDate(item.createdAt)}</span>
                  </div>
                  <h2>{title}</h2>
                  {item.message && <p>{item.message}</p>}
                </div>
                <Link
                  className="post-button"
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink aria-hidden="true" />
                  Aç
                </Link>
              </article>
            );
          })}

          {!visibleLinks.length && (
            <div className="studio-link-popout-empty">
              <Link2 aria-hidden="true" />
              <h2>Henüz yakalanmış link yok</h2>
              <p>
                Studio açıkken chat'ten link geçince bu pencere otomatik güncellenir.
              </p>
            </div>
          )}
        </section>

        <footer className="studio-link-popout-foot">
          Son yenileme: {new Date(clock).toLocaleTimeString("tr-TR")}
        </footer>
      </main>
    </ProtectedRoute>
  );
}
