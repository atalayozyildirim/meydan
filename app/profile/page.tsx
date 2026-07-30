"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { normalizeBadgeIds, type BadgeDefinition } from "../../lib/badge/badges";
import { uploadImageAsset } from "../../lib/client/clientUploads";
import { isApprovedCreator } from "../../lib/creator/creatorAccess";
import { ProfilePageView } from "./ProfilePageView";
import {
  MAX_LANDING_MEDIA,
  PROFILE_PAGE_QUERY,
  cleanLandingSlug,
  defaultLanding,
  formatBirthDayMonth,
  formatPostTime,
  hasLandingContent,
  normalizeLandingImages,
  readJson,
  type CreatorLanding,
  type CreatorLandingSection,
  type EditMode,
  type LandingMediaTarget,
  type LandingUploadProvider,
  type ProfilePost,
} from "./profilePageUtils";

export default function ProfilePage() {
  const { profile, user, refreshProfile } = useAuth();
  const { t } = useI18n();
  const [about, setAbout] = useState(profile?.about ?? "");
  const [username, setUsername] = useState(profile?.username ?? "");
  const [birthDate, setBirthDate] = useState(profile?.birthDate ?? "");
  const [kickUsername, setKickUsername] = useState(
    profile?.creatorLinks?.kickUsername ?? "",
  );
  const [twitchUsername, setTwitchUsername] = useState(
    profile?.creatorLinks?.twitchUsername ?? "",
  );
  const [instagram, setInstagram] = useState(profile?.socialLinks?.instagram ?? "");
  const [xHandle, setXHandle] = useState(profile?.socialLinks?.x ?? "");
  const [landing, setLanding] = useState<CreatorLanding>(() =>
    defaultLanding(profile?.creatorLanding),
  );
  const [profileStatus, setProfileStatus] = useState("");
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [customBadges, setCustomBadges] = useState<BadgeDefinition[]>([]);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editMode, setEditMode] = useState<EditMode>("profile");
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState("");
  const [landingUploadProvider, setLandingUploadProvider] =
    useState<LandingUploadProvider>("");
  const currentPhoto = profile?.photoURL || user?.photoURL || "";
  const canManageLanding = Boolean(
    profile &&
    (isApprovedCreator(profile) || profile.isAdmin || profile.role === "admin"),
  );
  const profileBadges = normalizeBadgeIds(
    profile?.badge,
    profile?.badges,
    profile?.isAdmin || profile?.role === "admin" ? "admin" : undefined,
  );
  const landingSlug = cleanLandingSlug(username);
  const landingPath = landingSlug ? `/l/${landingSlug}` : "";
  const landingCreated = hasLandingContent(profile?.creatorLanding);
  const landingUrl =
    typeof window === "undefined" || !landingPath
      ? landingPath
      : `${window.location.origin}${landingPath}`;
  const landingMediaUrls = normalizeLandingImages([
    landing.heroImageUrl ?? "",
    ...(landing.heroGalleryUrls ?? []),
  ]);
  const landingMediaUsesLocal =
    landingUploadProvider === "local" || landingMediaUrls.length > 0;

  useEffect(() => {
    setAbout(profile?.about ?? "");
    setUsername(profile?.username ?? "");
    setBirthDate(profile?.birthDate ?? "");
    setKickUsername(profile?.creatorLinks?.kickUsername ?? "");
    setTwitchUsername(profile?.creatorLinks?.twitchUsername ?? "");
    setInstagram(profile?.socialLinks?.instagram ?? "");
    setXHandle(profile?.socialLinks?.x ?? "");
    setLanding(defaultLanding(profile?.creatorLanding));
  }, [
    profile?.about,
    profile?.birthDate,
    profile?.creatorLinks,
    profile?.creatorLanding,
    profile?.socialLinks,
    profile?.username,
  ]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    void user
      .getIdToken()
      .then((token) =>
        fetch("/api/graphql", {
          method: "POST",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            query: PROFILE_PAGE_QUERY,
            variables: {
              uid: user.uid,
              authorId: user.uid,
              viewerId: user.uid,
              limit: 12,
            },
          }),
        }),
      )
      .then((response) =>
        readJson<{
          data?: {
            profile?: {
              about?: string;
              username?: string;
              birthDate?: string;
              creatorLinks?: { kickUsername?: string; twitchUsername?: string };
              creatorLanding?: CreatorLanding;
              socialLinks?: { instagram?: string; x?: string };
            } | null;
            feedPosts?: { posts?: ProfilePost[] };
          };
        }>(response),
      )
      .then((data) => {
        const nextProfile = data.data?.profile;
        if (!cancelled && nextProfile?.about !== undefined) {
          setAbout(nextProfile.about);
        }
        if (!cancelled && nextProfile?.username !== undefined) {
          setUsername(nextProfile.username);
        }
        if (!cancelled && nextProfile?.birthDate !== undefined) {
          setBirthDate(nextProfile.birthDate);
        }
        if (!cancelled && nextProfile?.creatorLinks) {
          setKickUsername(nextProfile.creatorLinks.kickUsername ?? "");
          setTwitchUsername(nextProfile.creatorLinks.twitchUsername ?? "");
        }
        if (!cancelled) {
          setLanding(defaultLanding(nextProfile?.creatorLanding));
        }
        if (!cancelled && nextProfile?.socialLinks) {
          setInstagram(nextProfile.socialLinks.instagram ?? "");
          setXHandle(nextProfile.socialLinks.x ?? "");
        }
        if (!cancelled) {
          setPosts(data.data?.feedPosts?.posts ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setPosts([]);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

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

  async function saveProfile() {
    if (!user) return;
    setIsSaving(true);
    setProfileStatus(t("profile.status.saving"));
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/profiles", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          uid: user.uid,
          displayName: profile?.displayName || user.email || "Meydan",
          username,
          birthDate,
          photoURL: currentPhoto,
          badge: profile?.badge,
          role: profile?.role,
          about,
          creatorLinks: {
            ...(profile?.creatorLinks ?? {}),
            kickUsername,
            twitchUsername,
          },
          socialLinks: {
            instagram,
            x: xHandle,
          },
        }),
      });
      if (!response.ok) throw new Error(t("profile.status.saveError"));
      await refreshProfile();
      setProfileStatus(t("profile.status.saved"));
      setIsEditOpen(false);
      window.setTimeout(() => setProfileStatus(""), 1600);
    } catch {
      setProfileStatus(t("profile.status.saveError"));
    } finally {
      setIsSaving(false);
    }
  }

  async function saveLanding() {
    if (!user) return;
    const cleanUsername = cleanLandingSlug(username);
    if (cleanUsername.length < 3) {
      setProfileStatus(t("landing.status.slugRequired"));
      window.setTimeout(() => setProfileStatus(""), 3200);
      return;
    }
    setIsSaving(true);
    setProfileStatus(t("landing.status.saving"));
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/profiles", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          uid: user.uid,
          displayName: profile?.displayName || user.email || "Meydan",
          creatorLanding: landing,
        }),
      });
      if (!response.ok) throw new Error(t("landing.status.saveError"));
      await refreshProfile();
      setProfileStatus(t("landing.status.saved"));
      setIsEditOpen(false);
      window.setTimeout(() => setProfileStatus(""), 1600);
    } catch {
      setProfileStatus(t("landing.status.saveError"));
    } finally {
      setIsSaving(false);
    }
  }

  async function copyLandingLink() {
    if (!landingUrl) return;
    await navigator.clipboard?.writeText(landingUrl).catch(() => null);
    setProfileStatus(t("landing.status.linkCopied"));
    window.setTimeout(() => setProfileStatus(""), 1600);
  }

  function updateLandingSection(id: string, patch: Partial<CreatorLandingSection>) {
    setLanding((current) => ({
      ...current,
      sections: (current.sections ?? []).map((section) =>
        section.id === id ? { ...section, ...patch } : section,
      ),
    }));
  }

  function addLandingSection(type: CreatorLandingSection["type"]) {
    const id = `section-${Date.now()}`;
    setLanding((current) => ({
      ...current,
      sections: [
        ...(current.sections ?? []),
        {
          id,
          type,
          title:
            type === "image"
              ? t("landing.section.imageTitle")
              : type === "link"
                ? t("landing.section.linkTitle")
                : t("landing.section.textTitle"),
          body: type === "text" ? t("landing.section.textBody") : "",
          label: type === "link" ? t("landing.section.linkLabel") : "",
        },
      ].slice(0, 8),
    }));
  }

  function removeLandingSection(id: string) {
    setLanding((current) => ({
      ...current,
      sections: (current.sections ?? []).filter((section) => section.id !== id),
    }));
  }

  function updateLandingMedia(urls: string[]) {
    const nextUrls = normalizeLandingImages(urls);
    setLanding((current) => ({
      ...current,
      heroImageUrl: nextUrls[0] ?? "",
      heroGalleryUrls: nextUrls.slice(1),
    }));
  }

  function setLandingMediaCover(url: string) {
    updateLandingMedia([url, ...landingMediaUrls.filter((item) => item !== url)]);
  }

  function moveLandingMedia(url: string, direction: -1 | 1) {
    const currentIndex = landingMediaUrls.indexOf(url);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= landingMediaUrls.length)
      return;
    const nextUrls = [...landingMediaUrls];
    [nextUrls[currentIndex], nextUrls[nextIndex]] = [
      nextUrls[nextIndex],
      nextUrls[currentIndex],
    ];
    updateLandingMedia(nextUrls);
  }

  async function uploadLandingImage(
    file: File | undefined,
    target: Exclude<LandingMediaTarget, "gallery">,
  ) {
    if (!file || !user) return;
    setUploadingTarget(target);
    setProfileStatus(t("landing.status.imageUploading"));
    try {
      const data = await uploadImageAsset(file, "landing");
      setLandingUploadProvider("local");
      if (target === "hero") {
        updateLandingMedia([data.url, ...landingMediaUrls]);
      } else if (target === "icon") {
        setLanding((current) => ({ ...current, metaIconUrl: data.url }));
      } else {
        updateLandingSection(target.slice("section:".length), {
          type: "image",
          imageUrl: data.url,
        });
      }
      setProfileStatus(t("landing.status.imageUploaded"));
      window.setTimeout(() => setProfileStatus(""), 1600);
    } catch (error) {
      setProfileStatus(
        error instanceof Error ? error.message : t("landing.status.imageUploadError"),
      );
    } finally {
      setUploadingTarget("");
    }
  }

  async function uploadLandingGallery(files: FileList | null | undefined) {
    if (!files?.length || !user) return;
    const openSlots = Math.max(0, MAX_LANDING_MEDIA - landingMediaUrls.length);
    if (openSlots <= 0) {
      setProfileStatus(t("landing.status.galleryLimit", { count: MAX_LANDING_MEDIA }));
      window.setTimeout(() => setProfileStatus(""), 1600);
      return;
    }
    const selected = Array.from(files).slice(0, openSlots);
    setUploadingTarget("gallery");
    setProfileStatus(t("landing.status.galleryUploadingLocal"));
    try {
      const uploaded = await Promise.all(
        selected.map((file) => uploadImageAsset(file, "landing")),
      );
      const uploadedUrls = uploaded.map((item) => item.url);
      setLandingUploadProvider("local");
      updateLandingMedia([...landingMediaUrls, ...uploadedUrls]);
      setProfileStatus(t("landing.status.galleryUploaded"));
      window.setTimeout(() => setProfileStatus(""), 1600);
    } catch (error) {
      setProfileStatus(
        error instanceof Error ? error.message : t("landing.status.galleryUploadError"),
      );
    } finally {
      setUploadingTarget("");
    }
  }

  function removeLandingGalleryImage(url: string) {
    updateLandingMedia(landingMediaUrls.filter((item) => item !== url));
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
    <ProfilePageView
      model={{
        KickSVG,
        MAX_LANDING_MEDIA,
        PROFILE_PAGE_QUERY,
        XSvg,
        about,
        addLandingSection,
        birthDate,
        canManageLanding,
        cleanLandingSlug,
        copyLandingLink,
        currentPhoto,
        customBadges,
        defaultLanding,
        editMode,
        formatBirthDayMonth,
        formatPostTime,
        hasLandingContent,
        instagram,
        isEditOpen,
        isSaving,
        kickUsername,
        landing,
        landingCreated,
        landingMediaUrls,
        landingMediaUsesLocal,
        landingPath,
        landingSlug,
        landingUploadProvider,
        landingUrl,
        moveLandingMedia,
        normalizeLandingImages,
        posts,
        profile,
        profileBadges,
        profileStatus,
        readJson,
        refreshProfile,
        removeLandingGalleryImage,
        removeLandingSection,
        saveLanding,
        saveProfile,
        setAbout,
        setBirthDate,
        setEditMode,
        setInstagram,
        setIsEditOpen,
        setIsSaving,
        setKickUsername,
        setLanding,
        setLandingMediaCover,
        setLandingUploadProvider,
        setPosts,
        setProfileStatus,
        setTwitchUsername,
        setUploadingTarget,
        setUsername,
        setXHandle,
        twitchUsername,
        updateLandingMedia,
        updateLandingSection,
        uploadLandingGallery,
        uploadLandingImage,
        uploadingTarget,
        user,
        username,
        xHandle,
      }}
    />
  );
}
