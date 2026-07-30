"use client";

import { ArrowRight, RefreshCw, Search, UserCheck, UserX } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import SocialLayout from "../../components/layout/SocialLayout";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { getProfilePath } from "../../lib/profile/profilePath";
import {
  getBadgeName,
  getBadgeToneClass,
  type BadgeDefinition,
} from "../../lib/badge/badges";

type FollowedProfile = {
  uid: string;
  displayName: string;
  username?: string;
  photoURL?: string;
  badge?: string;
  badges?: string[];
  role?: string;
  isAdmin?: boolean;
  followedAt?: string;
};

function formatFollowedAt(
  value: string | undefined,
  locale: "tr" | "en",
  fallback: string,
) {
  if (!value) return fallback;
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function FollowingPage() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const [profiles, setProfiles] = useState<FollowedProfile[]>([]);
  const [query, setQuery] = useState("");
  const [busyUid, setBusyUid] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [customBadges, setCustomBadges] = useState<BadgeDefinition[]>([]);

  async function loadFollowing() {
    if (!user?.uid) return;
    setIsLoading(true);
    setStatus("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch(
        `/api/follows?list=following&viewerId=${encodeURIComponent(user.uid)}&limit=120`,
        {
          cache: "no-store",

          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );
      const data = (await response.json().catch(() => null)) as {
        profiles?: FollowedProfile[];
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Takip listesi yüklenemedi.");
      setProfiles(data?.profiles ?? []);
    } catch (caught) {
      setStatus(
        caught instanceof Error ? caught.message : "Takip listesi yüklenemedi.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function unfollow(profile: FollowedProfile) {
    if (!user?.uid || busyUid) return;
    setBusyUid(profile.uid);
    setStatus("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/follows", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          followerId: user.uid,
          followingId: profile.uid,
          action: "unfollow",
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Takipten cikilamadi.");
      setProfiles((current) => current.filter((item) => item.uid !== profile.uid));
      setStatus(`${profile.displayName} takip listesinden cikarildi.`);
    } catch (caught) {
      setStatus(caught instanceof Error ? caught.message : "Takipten cikilamadi.");
    } finally {
      setBusyUid("");
    }
  }

  useEffect(() => {
    void loadFollowing();
  }, [user?.uid]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/badges", { cache: "no-store" })
      .then((response) =>
        response.json().catch(() => ({}) as { badges?: BadgeDefinition[] }),
      )
      .then((data) => {
        if (!cancelled) setCustomBadges(data.badges ?? []);
      })
      .catch(() => {
        if (!cancelled) setCustomBadges([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleProfiles = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("tr-TR");
    if (!normalizedQuery) return profiles;
    return profiles.filter((profile) =>
      [
        profile.displayName,
        profile.username,
        profile.uid,
        profile.role,
        ...(profile.badges ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr-TR")
        .includes(normalizedQuery),
    );
  }, [profiles, query]);

  return (
    <SocialLayout>
      <section className="profile-page following-page">
        <div className="feed-title">
          <div>
            <p className="eyebrow">{t("following.eyebrow")}</p>
            <h1>{t("following.title")}</h1>
          </div>
          <button
            className="feed-refresh-icon"
            type="button"
            disabled={isLoading}
            onClick={() => void loadFollowing()}
            aria-label={t("following.refresh")}
          >
            <RefreshCw aria-hidden="true" />
          </button>
        </div>

        <section className="following-summary">
          <UserCheck aria-hidden="true" />
          <div>
            <span>{t("following.list")}</span>
            <strong>
              {profiles.length
                ? t("following.count", { count: profiles.length })
                : t("following.empty")}
            </strong>
            <p>
              {profiles.length ? t("following.manageCopy") : t("following.emptyCopy")}
            </p>
          </div>
          <Link className="outline-pill" href="/feed?source=following">
            {t("following.openFeed")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </section>

        <label className="following-search">
          <Search aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("following.search")}
          />
        </label>

        {status && <p className="feed-warning">{status}</p>}

        <div className="following-list">
          {visibleProfiles.map((profile) => (
            <article className="following-card" key={profile.uid}>
              <Link className="following-person" href={getProfilePath(profile)}>
                <span className="following-avatar">
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    profile.displayName.charAt(0).toLocaleUpperCase("tr-TR")
                  )}
                </span>
                <span>
                  <strong>{profile.displayName}</strong>
                  <small>
                    {profile.username ? `@${profile.username}` : profile.uid}
                  </small>
                  <em>
                    {formatFollowedAt(profile.followedAt, locale, t("following.since"))}
                  </em>
                </span>
              </Link>
              <div className="following-card-actions">
                <div className="profile-chip-row">
                  {(profile.badges ?? (profile.badge ? [profile.badge] : []))
                    .slice(0, 3)
                    .map((badge) => (
                      <span
                        className={`verified-chip badge-${getBadgeToneClass(
                          badge,
                          customBadges,
                        )}`}
                        key={badge}
                      >
                        {getBadgeName(badge, customBadges)}
                      </span>
                    ))}
                  {profile.isAdmin &&
                    !(profile.badges ?? []).includes("admin") &&
                    profile.badge !== "admin" && (
                      <span className="verified-chip badge-admin">Admin</span>
                    )}
                </div>
                <button
                  className="outline-pill following-unfollow"
                  type="button"
                  disabled={busyUid === profile.uid}
                  onClick={() => void unfollow(profile)}
                >
                  <UserX aria-hidden="true" />
                  {t("following.unfollow")}
                </button>
              </div>
            </article>
          ))}
        </div>

        {!isLoading && visibleProfiles.length === 0 && (
          <section className="following-empty">
            <h2>
              {profiles.length
                ? t("following.searchEmptyTitle")
                : t("following.emptyTitle")}
            </h2>
            <p>{t("following.emptyHelp")}</p>
            <Link className="post-button" href="/feed">
              {t("following.goFeed")}
            </Link>
          </section>
        )}
      </section>
    </SocialLayout>
  );
}
