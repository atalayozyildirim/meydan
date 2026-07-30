"use client";

import { Flame, MessageCircle, Sparkles, Users, Wifi, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { subscribeFeedRealtime } from "../../lib/feedService/feedRealtimeClient";
import { useI18n } from "@/context/I18nContext";

type LivePost = {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  authorBoosted?: boolean;
  text: string;
  createdAt: string;
  likes: number;
  supportTotal?: number;
  replies: number;
};

type FeedRealtimeEvent =
  | { type: "feed:post-created"; post: LivePost }
  | { type: "feed:post-updated"; post: LivePost }
  | { type: "feed:post-deleted"; id: string }
  | { type?: string };

type CommunityItem = {
  id: string;
  name: string;
  avatarUrl?: string;
  description?: string;
  creatorName?: string;
  badgeId: string;
  memberCount: number;
  joined?: boolean;
  boosted?: boolean;
};

const MAX_LIVE_POSTS = 12;
const MAX_VISIBLE_LIVE_POSTS = 3;
const MAX_POSTS_PER_AUTHOR = 1;
const BOOSTED_POST_WINDOW_HOURS = 24;
const POPULARITY_LIMITS = {
  likes: 3,
  replies: 2,
  supportTotal: 10,
};
const DESKTOP_RAIL_QUERY = "(min-width: 1281px)";

function isPopularPost(post: LivePost) {
  return (
    post.likes >= POPULARITY_LIMITS.likes ||
    post.replies >= POPULARITY_LIMITS.replies ||
    (post.supportTotal ?? 0) >= POPULARITY_LIMITS.supportTotal
  );
}

function isLiveFeedPost(post: LivePost) {
  // Boost profil seviyesinde oldugu icin kullanicinin tum eski postlarini
  // sag panele doldurmasin; yalnizca yakin tarihli boostlu postlar veya
  // gercekten populer paylasimlar gorunur.
  return isRecentBoostedPost(post) || isPopularPost(post);
}

function isRecentBoostedPost(post: LivePost) {
  if (!post.authorBoosted) return false;
  const createdAt = new Date(post.createdAt).getTime();
  if (!Number.isFinite(createdAt)) return false;
  const ageHours = (Date.now() - createdAt) / 3_600_000;
  return ageHours <= BOOSTED_POST_WINDOW_HOURS;
}

function scoreLivePost(post: LivePost) {
  const ageMinutes = Math.max(
    0,
    (Date.now() - new Date(post.createdAt).getTime()) / 60_000,
  );

  // 1) Yenilik puani: ilk dakikalarda post yukarida kalir, zaman gectikce etkisi azalir.
  const recencyScore = Math.max(0, 120 - ageMinutes * 3);

  // 2) Etkilesim puani: yorum daha guclu sinyal, destek paraya bagli oldugu icin agirligi kontrollu.
  const engagementScore =
    post.likes * 6 + post.replies * 12 + (post.supportTotal ?? 0) * 2;

  // 3) Boost puani: cuzdandan one cikarilan profiller canli akista ekstra gorunur.
  const boostScore = post.authorBoosted ? 35 : 0;

  return recencyScore + engagementScore + boostScore;
}

function mergePost(posts: LivePost[], nextPost: LivePost) {
  const merged = [nextPost, ...posts.filter((post) => post.id !== nextPost.id)];

  return merged
    .sort((first, second) => {
      const scoreDiff = scoreLivePost(second) - scoreLivePost(first);
      if (scoreDiff !== 0) return scoreDiff;
      return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
    })
    .slice(0, MAX_LIVE_POSTS);
}

function getVisibleLivePosts(posts: LivePost[]) {
  const authorCounts = new Map<string, number>();
  const ranked = [...posts].sort(
    (first, second) => scoreLivePost(second) - scoreLivePost(first),
  );

  return ranked
    .filter(isLiveFeedPost)
    .filter((post) => {
      const key = post.authorId || post.authorName;
      const current = authorCounts.get(key) ?? 0;
      if (current >= MAX_POSTS_PER_AUTHOR) return false;
      authorCounts.set(key, current + 1);
      return true;
    })
    .slice(0, MAX_VISIBLE_LIVE_POSTS);
}

function formatRelativeTime(value: string) {
  const diffMinutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60_000),
  );
  if (diffMinutes < 1) return "now";
  if (diffMinutes < 60) return `${diffMinutes} min`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return `${Math.floor(diffHours / 24)}d`;
}

function getCommunityInitials(name?: string) {
  return (name || "C").substring(0, 2).toLocaleUpperCase("en-US");
}

export default function LiveFeedRail() {
  const { user, refreshProfile } = useAuth();
  const [posts, setPosts] = useState<LivePost[]>([]);
  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [joiningCommunityId, setJoiningCommunityId] = useState("");
  const [connection, setConnection] = useState<"connecting" | "live" | "offline">(
    "connecting",
  );
  const [scoreClock, setScoreClock] = useState(() => Date.now());
  const [isDesktopRail, setIsDesktopRail] = useState(false);
  const { t } = useI18n();
  const visiblePosts = useMemo(() => {
    return getVisibleLivePosts(posts);
  }, [posts, scoreClock]);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_RAIL_QUERY);
    const sync = () => setIsDesktopRail(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isDesktopRail) return;
    const timer = window.setInterval(() => setScoreClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [isDesktopRail]);

  useEffect(() => {
    if (!isDesktopRail) return;
    let cancelled = false;
    const controller = new AbortController();

    function refreshCommunities() {
      const params = new URLSearchParams();
      if (user?.uid) params.set("viewerId", user.uid);
      params.set("filter", "live-rail");
      fetch(`/api/communities?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(
          (response) => response.json() as Promise<{ communities?: CommunityItem[] }>,
        )
        .then((data) => {
          if (!cancelled) setCommunities(data.communities ?? []);
        })
        .catch(() => null);
    }

    refreshCommunities();
    window.addEventListener("meydan:communities-updated", refreshCommunities);
    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener("meydan:communities-updated", refreshCommunities);
    };
  }, [isDesktopRail, user?.uid]);

  async function joinCommunity(community: CommunityItem) {
    if (!user?.uid || community.joined) return;
    setJoiningCommunityId(community.id);
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/communities", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          uid: user.uid,
          communityId: community.id,
          action: "join",
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        community?: CommunityItem;
      } | null;
      if (response.ok && payload?.community) {
        setCommunities((current) =>
          current.map((item) => (item.id === community.id ? payload.community! : item)),
        );
        void refreshProfile();
        window.dispatchEvent(new Event("meydan:communities-updated"));
      }
    } finally {
      setJoiningCommunityId("");
    }
  }

  useEffect(() => {
    if (!isDesktopRail) return;
    let cancelled = false;
    let refreshTimer: number | undefined;
    const controller = new AbortController();

    function refreshLivePosts() {
      fetch("/api/feed?limit=18&source=trending", {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((response) => response.json() as Promise<{ posts?: LivePost[] }>)
        .then((data) => {
          if (!cancelled) {
            setPosts(
              (data.posts ?? []).filter(isLiveFeedPost).slice(0, MAX_LIVE_POSTS),
            );
          }
        })
        .catch(() => null);
    }

    refreshLivePosts();
    refreshTimer = window.setInterval(refreshLivePosts, 120_000);

    return () => {
      cancelled = true;
      controller.abort();
      if (refreshTimer) window.clearInterval(refreshTimer);
    };
  }, [isDesktopRail]);

  useEffect(() => {
    if (!isDesktopRail) return;
    return subscribeFeedRealtime((event) => {
      let data: FeedRealtimeEvent;
      try {
        data = JSON.parse(event.data) as FeedRealtimeEvent;
      } catch {
        return;
      }

      if (
        (data.type === "feed:post-created" || data.type === "feed:post-updated") &&
        "post" in data &&
        data.post
      ) {
        setPosts((current) => mergePost(current, data.post));
      }

      if (data.type === "feed:post-deleted" && "id" in data && data.id) {
        setPosts((current) => current.filter((post) => post.id !== data.id));
      }
    }, setConnection);
  }, [isDesktopRail]);

  if (!isDesktopRail) return null;

  return (
    <aside className="live-feed-rail" aria-label="Live feed">
      <div className="live-feed-head">
        <div>
          <p className="eyebrow">{t("feed.live.title")}</p>
          <h2>Trend</h2>
        </div>
        <span className={`live-feed-state ${connection}`}>
          {connection === "live" ? (
            <Wifi aria-hidden="true" />
          ) : (
            <WifiOff aria-hidden="true" />
          )}
          {connection === "live" ? "live" : "connecting"}
        </span>
      </div>
      <div className="live-feed-list">
        {visiblePosts.length > 0 ? (
          visiblePosts.map((post) => (
            <Link className="live-feed-item" href={`/feed/${post.id}`} key={post.id}>
              <span className="live-feed-avatar">
                {post.authorPhoto ? (
                  <img
                    src={post.authorPhoto}
                    alt={post.authorName}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  post.authorName.charAt(0).toLocaleUpperCase("en-US")
                )}
              </span>
              <span>
                <strong>{post.authorName}</strong>
                <small>{formatRelativeTime(post.createdAt)}</small>
                <p>{post.text || "Spotify share"}</p>
                <span className="live-feed-metrics">
                  <span>
                    <Flame aria-hidden="true" />
                    {post.likes}
                  </span>
                  <span>
                    <MessageCircle aria-hidden="true" />
                    {post.replies}
                  </span>
                  <span>
                    <Sparkles aria-hidden="true" />
                    {post.supportTotal ?? 0}
                  </span>
                </span>
              </span>
            </Link>
          ))
        ) : (
          <p className="live-feed-empty">{t("feed.live")}</p>
        )}
      </div>
      <section className="community-rail" aria-label="Communities">
        <div className="live-feed-head community-rail-head">
          <div>
            <p className="eyebrow">{t("community.title")}</p>
            <h2>{t("community.createor")}</h2>
          </div>
          <Users aria-hidden="true" />
        </div>
        <div className="community-rail-list">
          {communities.length > 0 ? (
            communities.slice(0, 5).map((community) => (
              <article
                className={`community-rail-item ${community.boosted ? "boosted" : ""}`}
                key={community.id}
              >
                <span className="community-rail-badge">
                  {community.avatarUrl ? (
                    <img src={community.avatarUrl} alt={community.name} />
                  ) : (
                    getCommunityInitials(community.name)
                  )}
                </span>
                <div className="community-rail-copy">
                  <div className="community-rail-title-row">
                    <Link href={`/communities/${community.id}`}>
                      <strong>{community.name}</strong>
                    </Link>
                    {community.boosted && (
                      <span className="community-rail-boost">
                        <Flame aria-hidden="true" />
                        Boost
                      </span>
                    )}
                  </div>
                  <small>
                    {community.memberCount} members
                    {community.creatorName ? ` · ${community.creatorName}` : ""}
                  </small>
                  {community.description && <p>{community.description}</p>}
                  {user ? (
                    <button
                      className={community.joined ? "joined" : ""}
                      type="button"
                      disabled={community.joined || joiningCommunityId === community.id}
                      onClick={() => void joinCommunity(community)}
                    >
                      {community.joined ? "Badge owned" : "Join and get badge"}
                    </button>
                  ) : (
                    <Link
                      className="community-rail-login-link"
                      href="/login?next=%2Ffeed"
                    >
                      {t("auth.login")}
                    </Link>
                  )}
                </div>
              </article>
            ))
          ) : (
            <p className="live-feed-empty">{t("feed.live.empty")}</p>
          )}
        </div>
      </section>
    </aside>
  );
}
