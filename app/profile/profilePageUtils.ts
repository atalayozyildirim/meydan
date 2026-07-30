import type { SpotifyPlaylist } from "../../lib/platformApis/spotify";

export type ProfilePost = {
  id: string;
  authorName?: string;
  text: string;
  imageUrl?: string;
  spotifyPlaylist?: SpotifyPlaylist;
  createdAt: string;
  likes: number;
  replies: number;
};

export type CreatorLanding = {
  enabled?: boolean;
  show_support_feed?: boolean;
  theme?: "spotlight" | "neon" | "minimal";
  headline?: string;
  subheadline?: string;
  metaTitle?: string;
  metaIconUrl?: string;
  heroImageUrl?: string;
  heroGalleryUrls?: string[];
  accentColor?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryLabel?: string;
  secondaryUrl?: string;
  sections?: CreatorLandingSection[];
};

export type CreatorLandingSection = {
  id: string;
  type: "text" | "image" | "link";
  title?: string;
  body?: string;
  imageUrl?: string;
  url?: string;
  label?: string;
};

export type EditMode = "profile" | "landing";
export type LandingMediaTarget = "hero" | "icon" | "gallery" | `section:${string}`;
export type LandingUploadProvider = "local" | "";

export const MAX_LANDING_MEDIA = 8;

export const PROFILE_PAGE_QUERY = `
  query ProfilePage($uid: String!, $viewerId: String!, $authorId: String!, $limit: Int) {
    profile(uid: $uid) {
      about
      username
      birthDate
      creatorLinks {
        kickUsername
        twitchUsername
      }
      creatorLanding {
        enabled
        show_support_feed
        theme
        headline
        subheadline
        metaTitle
        metaIconUrl
        heroImageUrl
        heroGalleryUrls
        accentColor
        ctaLabel
        ctaUrl
        secondaryLabel
        secondaryUrl
        sections {
          id
          type
          title
          body
          imageUrl
          url
          label
        }
      }
      socialLinks {
        instagram
        x
      }
    }
    feedPosts(authorId: $authorId, viewerId: $viewerId, limit: $limit) {
      posts {
        id
        authorName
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
      }
    }
  }
`;

export async function readJson<T>(response: Response) {
  return (await response.json().catch(() => ({}))) as T;
}

export function defaultLanding(source?: CreatorLanding): CreatorLanding {
  return {
    enabled: source?.enabled ?? true,
    show_support_feed: source?.show_support_feed ?? true,
    theme: source?.theme ?? "spotlight",
    headline: source?.headline ?? "",
    subheadline: source?.subheadline ?? "",
    metaTitle: source?.metaTitle ?? "",
    metaIconUrl: source?.metaIconUrl ?? "",
    heroImageUrl: source?.heroImageUrl ?? "",
    heroGalleryUrls: normalizeLandingImages(source?.heroGalleryUrls ?? []),
    accentColor: source?.accentColor ?? "#1d9bf0",
    ctaLabel: source?.ctaLabel ?? "",
    ctaUrl: source?.ctaUrl ?? "",
    secondaryLabel: source?.secondaryLabel ?? "",
    secondaryUrl: source?.secondaryUrl ?? "",
    sections: source?.sections ?? [],
  };
}

export function hasLandingContent(source?: CreatorLanding) {
  if (!source) return false;
  return Boolean(
    source.headline ||
    source.subheadline ||
    source.metaTitle ||
    source.metaIconUrl ||
    source.heroImageUrl ||
    Boolean(source.heroGalleryUrls?.length) ||
    source.ctaUrl ||
    source.secondaryUrl ||
    source.sections?.some(
      (section) => section.title || section.body || section.imageUrl || section.url,
    ),
  );
}

export function normalizeLandingImages(urls: string[]) {
  return Array.from(new Set(urls.map((url) => url.trim()).filter(Boolean))).slice(
    0,
    MAX_LANDING_MEDIA,
  );
}

export function cleanLandingSlug(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 120);
}

export function formatBirthDayMonth(value: string, locale: "tr" | "en" = "tr") {
  if (!value) return locale === "tr" ? "Eklenmedi" : "Not added";
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return locale === "tr" ? "Eklenmedi" : "Not added";
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    day: "2-digit",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

export function formatPostTime(value: string, locale: "tr" | "en" = "tr") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
