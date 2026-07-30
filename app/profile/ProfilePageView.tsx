"use client";

import {
  BadgeCheck,
  Calendar,
  Copy,
  ExternalLink,
  Flame,
  Instagram,
  MessageCircle,
  Palette,
  Pencil,
  Sparkles,
  Twitch,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import SocialLayout from "../../components/layout/SocialLayout";
import { LoveProfileWelcome } from "../../components/profile/LoveProfileWelcome";
import { getBadgeName, getBadgeToneClass, type BadgeId } from "../../lib/badge/badges";
import { getSpotifyLabel } from "../../lib/platformApis/spotify";
import { isAtasLoveProfile } from "../../lib/profile/loveProfile";
import { ProfileLandingEditor } from "./ProfileLandingEditor";
import type { CreatorLanding, ProfilePost } from "./profilePageUtils";
import { useI18n } from "@/context/I18nContext";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type ProfilePageViewModel = Record<string, any> & {
  landing: CreatorLanding;
  landingMediaUrls: string[];
  posts: ProfilePost[];
  profileBadges: BadgeId[];
  setLanding: StateSetter<CreatorLanding>;
};

export function ProfilePageView({ model }: { model: ProfilePageViewModel }) {
  const {
    KickSVG,
    XSvg,
    about,
    birthDate,
    canManageLanding,
    copyLandingLink,
    currentPhoto,
    customBadges,
    editMode,
    formatBirthDayMonth,
    formatPostTime,
    instagram,
    isEditOpen,
    isSaving,
    kickUsername,
    landingCreated,
    landingPath,
    landingUrl,
    posts,
    profile,
    profileBadges,
    profileStatus,
    saveLanding,
    saveProfile,
    setAbout,
    setBirthDate,
    setEditMode,
    setInstagram,
    setIsEditOpen,
    setKickUsername,
    setProfileStatus,
    setTwitchUsername,
    setUsername,
    setXHandle,
    twitchUsername,
    user,
    username,
    xHandle,
  } = model;
  const { locale, t } = useI18n();
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const profileFallback = (profile?.displayName || user?.email || "E")
    .charAt(0)
    .toLocaleUpperCase(locale === "tr" ? "tr-TR" : "en-US");
  const showAtasLoveWelcome = isAtasLoveProfile({
    displayName: profile?.displayName,
    username,
    creatorLinks: { kickUsername },
  });
  useEffect(() => {
    setProfileImageFailed(false);
  }, [currentPhoto]);

  return (
    <SocialLayout>
      <section className="profile-page">
        <div className="feed-title">
          <div>
            <p className="eyebrow">{t("profile.title")}</p>
            <h1>{profile?.displayName || t("profile.memberFallback")}</h1>
          </div>
        </div>
        <div className="profile-cover" />
        <div className="profile-summary">
          {showAtasLoveWelcome && <LoveProfileWelcome />}
          <div className="profile-avatar">
            {currentPhoto && !profileImageFailed ? (
              <img
                src={currentPhoto}
                alt={profile?.displayName || user?.email || t("profile.title")}
                referrerPolicy="no-referrer"
                onError={() => setProfileImageFailed(true)}
              />
            ) : (
              profileFallback
            )}
          </div>
          <div className="profile-summary-copy">
            <h1>{profile?.displayName || t("profile.memberFallback")}</h1>
            <p>{username ? `@${username}` : t("profile.username")}</p>
            <div className="profile-chip-row">
              <span className="verified-chip">
                <BadgeCheck aria-hidden="true" />
                {t("nav.approved")}
              </span>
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
              <span className="verified-chip">
                <Sparkles aria-hidden="true" />
                {profile?.supportBalance ?? 0} Fire
              </span>
            </div>
          </div>
        </div>
        <div className="profile-grid profile-stats-strip">
          <article>
            <UserRound aria-hidden="true" />
            <span>{t("profile.username")}</span>
            <strong>{username ? `@${username}` : t("profile.notAdded")}</strong>
          </article>
          <article>
            <Calendar aria-hidden="true" />
            <span>{t("profile.birthday")}</span>
            <strong>{formatBirthDayMonth(birthDate, locale)}</strong>
          </article>
          <article>
            <Sparkles aria-hidden="true" />
            <span>Fire {t("profile.balance")}</span>
            <strong>{profile?.tokenBalance ?? 0}</strong>
          </article>
          <article className="profile-social-stat">
            <section className="test2-1">
              <div className="profile-social-grid">
                {[
                  {
                    key: "kick",
                    label: "Kick",
                    value: kickUsername,
                    href: `https://kick.com/${kickUsername}`,
                    icon: KickSVG,
                  },
                  {
                    key: "twitch",
                    label: "Twitch",
                    value: twitchUsername,
                    href: `https://twitch.tv/${twitchUsername}`,
                    icon: Twitch,
                  },
                  {
                    key: "instagram",
                    label: "Instagram",
                    value: instagram,
                    href: `https://instagram.com/${instagram}`,
                    icon: Instagram,
                  },
                  {
                    key: "x",
                    label: "X",
                    value: xHandle,
                    href: `https://x.com/${xHandle}`,
                    icon: XSvg,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  const value = item.value.replace(/^@+/, "");
                  return value ? (
                    <a
                      className={`social-${item.key}`}
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      key={item.key}
                    >
                      <Icon aria-hidden="true" />
                    </a>
                  ) : null;
                })}
                {!kickUsername && !twitchUsername && !instagram && !xHandle && (
                  <p className="profile-social-empty">{t("profile.socialEmpty")}</p>
                )}
              </div>
            </section>
          </article>
        </div>
        <section className="profile-action-panel">
          <div>
            <p className="eyebrow">{t("profile.about")}</p>
            <h2>{t("profile")}</h2>
            <p className="profile-about-text">{about || t("profile.aboutEmpty")}</p>
          </div>
          <div className="profile-action-buttons">
            <Link className="outline-pill profile-following-link" href="/following">
              <UsersRound aria-hidden="true" />
              {t("profile.follow")}
            </Link>
            <button
              className="outline-pill"
              type="button"
              onClick={() => {
                setEditMode("profile");
                setIsEditOpen(true);
              }}
            >
              <Pencil aria-hidden="true" />
              {t("profile.edit")}
            </button>
          </div>
          {profileStatus && <p className="copy">{profileStatus}</p>}
        </section>

        {canManageLanding && (
          <section className="creator-landing-panel">
            <div className="one-love-one-house">
              <p className="eyebrow">{t("profile.creatorWebsite")}</p>
              <h2>
                {landingCreated
                  ? t("profile.landing.readyTitle")
                  : t("profile.landing.emptyTitle")}
              </h2>
              <p>
                {landingCreated
                  ? t("profile.creator.message")
                  : t("profile.creator.message.two")}{" "}
                {t("profile.landing.linkLabel")}:{" "}
                {landingPath ? (
                  <Link href={landingPath} target="_blank">
                    {landingPath}
                  </Link>
                ) : (
                  t("profile.landing.username")
                )}
              </p>
            </div>
            <div className="creator-landing-actions">
              <button
                className="outline-pill"
                type="button"
                onClick={copyLandingLink}
                disabled={!landingUrl}
              >
                <Copy aria-hidden="true" />
                {t("profile.copy.link")}
              </button>
              <button
                className="post-button"
                type="button"
                onClick={() => {
                  if (!username.trim()) {
                    setProfileStatus(t("landing.status.slugRequired"));
                    window.setTimeout(() => setProfileStatus(""), 3200);
                    return;
                  }
                  setEditMode("landing");
                  setIsEditOpen(true);
                }}
              >
                <Palette aria-hidden="true" />
                {landingCreated
                  ? t("profile.landing.design")
                  : t("profile.landing.create")}
              </button>
            </div>
          </section>
        )}

        <section className="profile-posts">
          <div className="profile-section-title">
            <p className="eyebrow">{t("feed.posts")}</p>
            <h2>{t("feed.history")}</h2>
          </div>
          {posts.length > 0 ? (
            posts.map((post) => (
              <article className="profile-post-row" key={post.id}>
                <Link className="profile-post-main" href={`/feed/${post.id}`}>
                  {formatPostTime(post.createdAt, locale) && (
                    <span className="public-post-time">
                      {formatPostTime(post.createdAt, locale)}
                    </span>
                  )}
                  <p className={!post.text ? "profile-post-placeholder" : undefined}>
                    {post.text || t("profile.spotifyShare")}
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
                  <div className="post-stats">
                    <span>
                      <Flame aria-hidden="true" />
                      {post.likes}
                    </span>
                    <span>
                      <MessageCircle aria-hidden="true" />
                      {post.replies}
                    </span>
                  </div>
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
                        {t("profile.openSpotify")}
                        <ExternalLink aria-hidden="true" />
                      </a>
                    </div>
                    <iframe
                      title={`${post.authorName ?? profile?.displayName ?? t("profile.title")} ${getSpotifyLabel(post.spotifyPlaylist)}`}
                      src={post.spotifyPlaylist.embedUrl}
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                    />
                  </div>
                )}
              </article>
            ))
          ) : (
            <p className="feed-warning">{t("profile.feed.waring")}</p>
          )}
        </section>
        {isEditOpen && (
          <div
            className="report-modal-backdrop"
            onClick={() => {
              if (!isSaving) setIsEditOpen(false);
            }}
          >
            <form
              className={
                editMode === "landing"
                  ? "report-modal creator-builder-modal"
                  : "report-modal profile-edit-modal"
              }
              onClick={(event) => event.stopPropagation()}
              onSubmit={(event) => {
                event.preventDefault();
                void (editMode === "landing" ? saveLanding() : saveProfile());
              }}
            >
              <div className="report-modal-head">
                <div>
                  <p className="eyebrow">
                    {editMode === "landing"
                      ? t("profileLanding.eyebrow")
                      : t("profile.modal.profileEyebrow")}
                  </p>
                  <h2>
                    {editMode === "landing"
                      ? t("profile.modal.landingTitle")
                      : t("profile.modal.profileTitle")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  aria-label={t("common.close")}
                  disabled={isSaving}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className={`creator-builder-body ${editMode}-only`}>
                {editMode === "profile" && (
                  <div className="creator-builder-column">
                    <div className="creator-builder-section">
                      <div className="creator-builder-section-head">
                        <p className="eyebrow">{t("profile.title")}</p>
                        <strong>{t("profile.basicInfo")}</strong>
                      </div>
                      <div className="profile-form-grid">
                        <label className="field-label">
                          {t("profile.usernameForLanding")}
                          <div className="input-wrap">
                            <UserRound aria-hidden="true" />
                            <input
                              value={username}
                              onChange={(event) => setUsername(event.target.value)}
                              maxLength={24}
                              placeholder="kedi"
                            />
                          </div>
                        </label>
                        <label className="field-label">
                          {t("profile.birthday")}
                          <div className="input-wrap">
                            <Calendar aria-hidden="true" />
                            <input
                              type="date"
                              value={birthDate}
                              onChange={(event) => setBirthDate(event.target.value)}
                            />
                          </div>
                        </label>
                      </div>
                      <textarea
                        value={about}
                        onChange={(event) => setAbout(event.target.value)}
                        maxLength={180}
                        placeholder={t("profile.aboutPlaceholder")}
                      />
                    </div>

                    <div className="creator-builder-section">
                      <div className="creator-builder-section-head">
                        <p className="eyebrow">{t("profile.social")}</p>
                        <strong>{t("profile.provider")}</strong>
                      </div>
                      <div className="profile-form-grid">
                        <label className="field-label">
                          Kick
                          <div className="input-wrap">
                            <Sparkles aria-hidden="true" />
                            <input
                              value={kickUsername}
                              onChange={(event) => setKickUsername(event.target.value)}
                              maxLength={80}
                              placeholder="kick_kullanici"
                            />
                          </div>
                        </label>
                        <label className="field-label">
                          Twitch
                          <div className="input-wrap">
                            <Twitch aria-hidden="true" />
                            <input
                              value={twitchUsername}
                              onChange={(event) =>
                                setTwitchUsername(event.target.value)
                              }
                              maxLength={80}
                              placeholder="twitch_kullanici"
                            />
                          </div>
                        </label>
                        <label className="field-label">
                          Instagram
                          <div className="input-wrap">
                            <Instagram aria-hidden="true" />
                            <input
                              value={instagram}
                              onChange={(event) => setInstagram(event.target.value)}
                              maxLength={80}
                              placeholder="instagram"
                            />
                          </div>
                        </label>
                        <label className="field-label">
                          X
                          <div className="input-wrap">
                            <ExternalLink aria-hidden="true" />
                            <input
                              value={xHandle}
                              onChange={(event) => setXHandle(event.target.value)}
                              maxLength={80}
                              placeholder="x_hesabi"
                            />
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {editMode === "landing" && canManageLanding && (
                  <ProfileLandingEditor model={model} />
                )}
              </div>
              <div className="report-modal-actions">
                <span>
                  {profileStatus ||
                    (editMode === "landing"
                      ? t("profile.modal.message")
                      : `${180 - about.length}`)}
                </span>
                <button className="post-button" type="submit" disabled={isSaving}>
                  {isSaving
                    ? t("common.saving")
                    : editMode === "landing"
                      ? t("landing.save")
                      : t("profile.save")}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </SocialLayout>
  );
}
