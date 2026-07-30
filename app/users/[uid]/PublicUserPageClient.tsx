"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { UserProfile } from "../../../context/AuthContext";
import { useAuth } from "../../../context/AuthContext";
import { normalizeBadgeIds, type BadgeDefinition } from "../../../lib/badge/badges";
import { type SpotifyPlaylist } from "../../../lib/platformApis/spotify";
import { PublicUserPageView } from "./PublicUserPageView";

type FeedPost = {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  authorBadge?: string;
  authorBadges?: string[];
  text: string;
  imageUrl?: string;
  spotifyPlaylist?: SpotifyPlaylist;
  createdAt: string;
  likes: number;
  replies: number;
  supportTotal?: number;
};

type SocialProfile = {
  uid: string;
  email?: string;
  displayName?: string;
  username?: string;
  photoURL?: string;
  badge?: string;
  badges?: string[];
  role?: string;
  about?: string;
  creatorLinks?: {
    kickUsername?: string;
    twitchUsername?: string;
  };
  socialLinks?: {
    instagram?: string;
    x?: string;
  };
  isVerifiedAlevi?: boolean;
  verificationStatus?: UserProfile["verificationStatus"];
  isBanned?: boolean;
  isAdmin?: boolean;
};

const USER_DETAIL_QUERY = `
  query UserDetail($uid: String!, $authorId: String!, $viewerId: String, $limit: Int) {
    profile(uid: $uid) {
      uid
      displayName
      username
      photoURL
      badge
      badges
      role
      about
      creatorLinks {
        kickUsername
        twitchUsername
      }
      socialLinks {
        instagram
        x
      }
      isVerifiedAlevi
      verificationStatus
      isBanned
      isAdmin
    }
    feedPosts(authorId: $authorId, viewerId: $viewerId, limit: $limit) {
      posts {
        id
        authorId
        authorName
        authorPhoto
        authorBadge
        authorBadges
        text
        imageUrl
        spotifyPlaylist {
          kind
          url
          embedUrl
        }
        createdAt
        likes
        replies
        supportTotal
      }
    }
  }
`;

function formatTime(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

async function readJson<T>(response: Response | null) {
  if (!response) return {} as T;
  return (await response.json().catch(() => ({}))) as T;
}

function socialToUserProfile(uid: string, socialProfile: SocialProfile): UserProfile {
  const role = (socialProfile.role as UserProfile["role"]) ?? "user";
  return {
    uid,
    email: socialProfile.email ?? "",
    displayName: socialProfile.displayName || socialProfile.email || "Meydan uyesi",
    username: socialProfile.username,
    photoURL: socialProfile.photoURL,
    isVerifiedAlevi: socialProfile.isVerifiedAlevi ?? true,
    verificationStatus: socialProfile.verificationStatus ?? "approved",
    isBanned: socialProfile.isBanned ?? false,
    isAdmin: socialProfile.isAdmin ?? role === "admin",
    role,
    about: socialProfile.about,
    creatorLinks: socialProfile.creatorLinks,
    socialLinks: socialProfile.socialLinks,
    badge: socialProfile.badge as UserProfile["badge"],
    badges: socialProfile.badges ?? (socialProfile.badge ? [socialProfile.badge] : []),
  };
}

function postToUserProfile(uid: string, post: FeedPost): UserProfile {
  return {
    uid,
    email: "",
    displayName: post.authorName || "Meydan uyesi",
    photoURL: post.authorPhoto,
    isVerifiedAlevi: true,
    verificationStatus: "approved",
    isBanned: false,
    isAdmin: false,
    role: "user",
    badge: post.authorBadge as UserProfile["badge"],
    badges: post.authorBadges ?? (post.authorBadge ? [post.authorBadge] : []),
  };
}

export function PublicUserPageClient({ uid }: { uid?: string }) {
  const params = useParams<{ uid: string }>();
  const profileUid = uid ?? params.uid;
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [customBadges, setCustomBadges] = useState<BadgeDefinition[]>([]);
  const [followState, setFollowState] = useState({
    following: false,
    followersCount: 0,
    followingCount: 0,
  });
  const [isFollowBusy, setIsFollowBusy] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const profileBadges = normalizeBadgeIds(profile?.badge, profile?.badges);
  const totalLikes = posts.reduce((total, post) => total + post.likes, 0);

  useEffect(() => {
    async function loadUser() {
      let foundProfile = false;
      setIsLoading(true);
      setError("");

      function applyProfile(nextProfile: UserProfile) {
        foundProfile = true;
        setProfile((current) =>
          current
            ? {
                ...current,
                ...nextProfile,
                uid: profileUid,
                role: (nextProfile.role || current.role) as UserProfile["role"],
                badge: (nextProfile.badge || current.badge) as UserProfile["badge"],
                badges: normalizeBadgeIds(
                  nextProfile.badge,
                  nextProfile.badges,
                  current.badge,
                  current.badges,
                ),
              }
            : nextProfile,
        );
        setIsLoading(false);
      }

      const token = user ? await user.getIdToken().catch(() => "") : "";
      await fetch("/api/graphql", {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          query: USER_DETAIL_QUERY,
          variables: {
            uid: profileUid,
            authorId: profileUid,
            viewerId: user?.uid ?? "",
            limit: 12,
          },
        }),
      })
        .then((response) =>
          readJson<{
            data?: {
              profile?: SocialProfile | null;
              feedPosts?: { posts?: FeedPost[] };
            };
          }>(response),
        )
        .then((data) => {
          if (data.data?.profile) {
            applyProfile(socialToUserProfile(profileUid, data.data.profile));
          }
          const userPosts = data.data?.feedPosts?.posts ?? [];
          setPosts(userPosts);
          if (userPosts[0] && !foundProfile) {
            applyProfile(postToUserProfile(profileUid, userPosts[0]));
          }
        });

      await fetch(`/api/profiles?uid=${encodeURIComponent(profileUid)}&fresh=1`, {
        cache: "no-store",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
        .then((response) => readJson<{ profile?: SocialProfile | null }>(response))
        .then((data) => {
          if (data.profile) {
            applyProfile(socialToUserProfile(profileUid, data.profile));
          }
        })
        .catch(() => null);

      if (!foundProfile) setError("Kullanici bulunamadi.");
    }

    loadUser()
      .catch(() => setError("Profil yuklenemedi."))
      .finally(() => setIsLoading(false));
  }, [profileUid, user]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/badges", { cache: "no-store" })
      .then((response) => readJson<{ badges?: BadgeDefinition[] }>(response))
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

  useEffect(() => {
    let cancelled = false;
    async function loadFollowState() {
      const token = user ? await user.getIdToken().catch(() => "") : "";
      const response = await fetch(
        `/api/follows?targetId=${encodeURIComponent(profileUid)}&viewerId=${encodeURIComponent(user?.uid ?? "")}`,
        {
          cache: "no-store",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );
      return response;
    }
    void loadFollowState()
      .then((response) =>
        readJson<{
          following?: boolean;
          followersCount?: number;
          followingCount?: number;
        }>(response),
      )
      .then((data) => {
        if (!cancelled) {
          setFollowState({
            following: Boolean(data.following),
            followersCount: Number(data.followersCount ?? 0),
            followingCount: Number(data.followingCount ?? 0),
          });
        }
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [profileUid, user?.uid]);

  async function toggleFollow() {
    if (!user || user.uid === profileUid) return;
    setIsFollowBusy(true);
    setError("");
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
          followingId: profileUid,
          action: followState.following ? "unfollow" : "follow",
        }),
      });
      const data = await readJson<{
        error?: string;
        following?: boolean;
        followersCount?: number;
        followingCount?: number;
      }>(response);
      if (!response.ok) throw new Error(data.error ?? "Takip islemi tamamlanamadi.");
      setFollowState({
        following: Boolean(data.following),
        followersCount: Number(data.followersCount ?? 0),
        followingCount: Number(data.followingCount ?? 0),
      });
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Takip islemi tamamlanamadi.",
      );
    } finally {
      setIsFollowBusy(false);
    }
  }
  const XSvg = () => {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" xmlSpace="preserve" viewBox="0 0 512 512">
        <path
          fill="#f2f2f2"
          d="M304.7 216.8 495.2 0h-45.1L284.6 188.2 152.6 0H.2l199.7 284.7L.2 512h45.1L220 313.2 359.4 512h152.3M61.6 33.3h69.3l319.1 447h-69.3"
        />
      </svg>
    );
  };
  const KickSVG = () => {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1539.02 1539.02">
        <path d="M0 0h1539.02v1539.02H0z" />
        <path
          d="M278.26 216.86H646.7v245.62h122.81V339.67h122.81V216.86h368.43v368.43h-122.81V708.1h-122.81v122.81h122.81v122.81h122.81v368.44H892.32v-122.81H769.51v-122.81H646.7v245.62H278.26z"
          style={{ fill: "#53fc19", fillRule: "evenodd" }}
        />
      </svg>
    );
  };
  return (
    <PublicUserPageView
      model={{
        KickSVG,
        USER_DETAIL_QUERY,
        XSvg,
        error,
        followState,
        formatTime,
        customBadges,
        isFollowBusy,
        isLoading,
        params: { uid: profileUid },
        postToUserProfile,
        posts,
        profile,
        profileBadges,
        readJson,
        setError,
        setFollowState,
        setIsFollowBusy,
        setIsLoading,
        setPosts,
        setProfile,
        socialToUserProfile,
        toggleFollow,
        totalLikes,
        user,
      }}
    />
  );
}
