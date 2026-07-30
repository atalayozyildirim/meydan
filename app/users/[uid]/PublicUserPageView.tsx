"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Flame,
  Instagram,
  MessageCircle,
  Sparkles,
  Twitch,
  UserCheck,
  UserPlus,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import SocialLayout from "../../../components/layout/SocialLayout";
import { LoveProfileWelcome } from "../../../components/profile/LoveProfileWelcome";
import {
  getBadgeName,
  getBadgeToneClass,
  type BadgeId,
} from "../../../lib/badge/badges";
import {
  getSpotifyLabel,
  type SpotifyPlaylist,
} from "../../../lib/platformApis/spotify";
import { isAtasLoveProfile } from "../../../lib/profile/loveProfile";

type PublicFeedPost = {
  id: string;
  authorName: string;
  text: string;
  imageUrl?: string;
  spotifyPlaylist?: SpotifyPlaylist;
  createdAt: string;
  likes: number;
  replies: number;
  supportTotal?: number;
};

type PublicUserPageViewModel = Record<string, any> & {
  posts: PublicFeedPost[];
  profileBadges: BadgeId[];
};

export function PublicUserPageView({ model }: { model: PublicUserPageViewModel }) {
  const {
    KickSVG,
    XSvg,
    error,
    followState,
    formatTime,
    customBadges,
    isFollowBusy,
    isLoading,
    params,
    posts,
    profile,
    profileBadges,
    toggleFollow,
    totalLikes,
    user,
  } = model;
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const showAtasLoveWelcome = isAtasLoveProfile(profile);
  const showVerifiedChip = Boolean(
    profile?.isVerifiedAlevi ||
      profile?.verificationStatus === "approved" ||
      profileBadges.includes("alevi"),
  );
  useEffect(() => {
    setProfileImageFailed(false);
  }, [profile?.photoURL]);
  return (
    <SocialLayout>
      <section className="profile-page">
        <div className="feed-title detail-title">
          <Link className="back-link" href="/feed">
            <ArrowLeft aria-hidden="true" />
          </Link>
          <div>
            <p className="eyebrow">Kullanıcı profili</p>
            <h1>{profile?.displayName || "Profil"}</h1>
          </div>
        </div>

        {error && <p className="error detail-error">{error}</p>}

        {isLoading ? (
          <div className="detail-loading" aria-live="polite">
            <div className="loading-orbit" />
            <div className="skeleton-post">
              <span />
              <div>
                <i />
                <i />
                <i />
              </div>
            </div>
            <p>Profil yükleniyor...</p>
          </div>
        ) : profile ? (
          <>
            <div className="profile-cover public-profile-cover" />
            <div className="profile-summary public-profile-summary">
              {showAtasLoveWelcome && (
                <LoveProfileWelcome className="public-love-profile" />
              )}
              <div className="profile-avatar">
                {profile.photoURL && !profileImageFailed ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setProfileImageFailed(true)}
                  />
                ) : (
                  profile.displayName.charAt(0).toLocaleUpperCase("tr-TR")
                )}
              </div>
              <div className="profile-summary-copy">
                <h1>{profile.displayName}</h1>
                {profile.username && <p className="copy">@{profile.username}</p>}
                <div className="profile-chip-row">
                  {showVerifiedChip && (
                    <span className="verified-chip">
                      <BadgeCheck aria-hidden="true" />
                      Onaylı
                    </span>
                  )}
                  {profileBadges.map((badge) => (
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
                </div>
                {profile.about && <p className="profile-about-text">{profile.about}</p>}
                {user && user.uid !== params.uid && (
                  <button
                    className="outline-pill profile-follow-button"
                    type="button"
                    disabled={isFollowBusy}
                    onClick={() => void toggleFollow()}
                  >
                    {followState.following ? (
                      <UserCheck aria-hidden="true" />
                    ) : (
                      <UserPlus aria-hidden="true" />
                    )}
                    {followState.following ? "Takiptesin" : "Takip et"}
                  </button>
                )}
              </div>
            </div>

            <div className="profile-grid profile-stats-strip public-profile-stats">
              <article>
                <UserRound aria-hidden="true" />
                <span>Kullanıcı adı</span>
                <strong>
                  {profile.username ? `@${profile.username}` : "Eklenmedi"}
                </strong>
              </article>
              <article>
                <MessageCircle aria-hidden="true" />
                <span>Paylaşım</span>
                <strong>{posts.length}</strong>
              </article>
              <article>
                <Flame aria-hidden="true" />
                <span>Toplam beğeni</span>
                <strong>{totalLikes}</strong>
              </article>
              <article>
                <UserPlus aria-hidden="true" />
                <span>Takipçi</span>
                <strong>{followState.followersCount}</strong>
              </article>
              <article>
                <UserCheck aria-hidden="true" />
                <span>Takip</span>
                <strong>{followState.followingCount}</strong>
              </article>
              <article className="profile-social-stat">
                <section className="test2-1">
                  <div className="profile-social-grid">
                    {[
                      {
                        key: "kick",
                        label: "Kick",
                        value: profile.creatorLinks?.kickUsername,
                        href: `https://kick.com/${profile.creatorLinks?.kickUsername}`,
                        icon: KickSVG,
                      },
                      {
                        key: "twitch",
                        label: "Twitch",
                        value: profile.creatorLinks?.twitchUsername,
                        href: `https://twitch.tv/${profile.creatorLinks?.twitchUsername}`,
                        icon: Twitch,
                      },
                      {
                        key: "instagram",
                        label: "Instagram",
                        value: profile.socialLinks?.instagram,
                        href: `https://instagram.com/${profile.socialLinks?.instagram}`,
                        icon: Instagram,
                      },
                      {
                        key: "x",
                        label: "X",
                        value: profile.socialLinks?.x,
                        href: `https://x.com/${profile.socialLinks?.x}`,
                        icon: XSvg,
                      },
                    ].map((item: any) => {
                      const Icon = item.icon;
                      const value =
                        typeof item.value === "string"
                          ? item.value.trim().replace(/^@+/, "")
                          : "";
                      const href =
                        item.key === "kick"
                          ? `https://kick.com/${value}`
                          : item.key === "twitch"
                            ? `https://twitch.tv/${value}`
                            : item.key === "instagram"
                              ? `https://instagram.com/${value}`
                              : item.key === "x"
                                ? `https://x.com/${value}`
                                : "";
                      return value ? (
                        <Link
                          className={`social-${item.key}`}
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          key={item.key}
                        >
                          <Icon aria-hidden="true" />
                        </Link>
                      ) : null;
                    })}
                    {!profile.creatorLinks?.kickUsername &&
                      !profile.creatorLinks?.twitchUsername &&
                      !profile.socialLinks?.instagram &&
                      !profile.socialLinks?.x && (
                        <p className="profile-social-empty">
                          Sosyal medya hesabı eklenmedi.
                        </p>
                      )}
                  </div>
                </section>
              </article>
            </div>

            <div className="profile-posts">
              <div className="profile-section-title">
                <p className="eyebrow">Paylaşımlar</p>
                <h2>{profile.displayName} akışı</h2>
              </div>
              {posts.length ? (
                posts.map((post) => (
                  <article className="profile-post-row" key={post.id}>
                    <Link className="profile-post-main" href={`/feed/${post.id}`}>
                      <span className="public-post-time">
                        {formatTime(post.createdAt)}
                      </span>
                      <p
                        className={!post.text ? "profile-post-placeholder" : undefined}
                      >
                        {post.text || "Spotify paylaşımı"}
                      </p>
                      {post.imageUrl && (
                        <img
                          className="profile-post-media"
                          src={post.imageUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <small>
                        <Flame aria-hidden="true" />
                        {post.likes}
                        <MessageCircle aria-hidden="true" />
                        {post.replies}
                        <Sparkles aria-hidden="true" />
                        {post.supportTotal ?? 0}
                      </small>
                    </Link>
                    {post.spotifyPlaylist && (
                      <div className="spotify-card profile-post-spotify">
                        <div className="spotify-card-head">
                          <span>{getSpotifyLabel(post.spotifyPlaylist)}</span>
                          <a
                            href={post.spotifyPlaylist.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Spotify'da aç
                          </a>
                        </div>
                        <iframe
                          title={`${post.authorName || profile.displayName} ${getSpotifyLabel(post.spotifyPlaylist)}`}
                          src={post.spotifyPlaylist.embedUrl}
                          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                          loading="lazy"
                        />
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <p className="feed-warning detail-empty">
                  Bu kullanıcı henüz paylaşım yapmamış.
                </p>
              )}
            </div>
          </>
        ) : null}
      </section>
    </SocialLayout>
  );
}
