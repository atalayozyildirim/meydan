import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import { absoluteUrl, getSiteUrl, truncateSeoText } from "../../../lib/seo/seo";
import {
  InstagramIcon,
  KickIcon,
  TwitchIcon,
  XIcon,
} from "../../../components/creator/CreatorLandingIcons";
import { cleanPlainText } from "../../../lib/security/xss";

export const dynamic = "force-dynamic";

type CreatorLandingProfile = {
  uid: string;
  displayName?: string;
  username?: string;
  about?: string;
  role?: string;
  influencerApprovedAt?: string;
  isBanned?: boolean;
  isAdmin?: boolean;
  creatorLinks?: {
    kickUsername?: string;
    twitchUsername?: string;
    youtubeUrl?: string;
    liveUrl?: string;
  };
  socialLinks?: {
    instagram?: string;
    x?: string;
  };
  creatorLanding?: {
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
    sections?: Array<{
      id: string;
      type: "text" | "image" | "link";
      title?: string;
      body?: string;
      imageUrl?: string;
      url?: string;
      label?: string;
    }>;
  };
};

type SupportActivity = {
  id: string;
  supporterName: string;
  amountFire: number;
  message?: string;
  createdAt: string;
};

function cleanSlug(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 120);
}

function safeUrl(value?: string) {
  const url = cleanPlainText(value, 900);
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol)) return "";
    parsed.username = "";
    parsed.password = "";
    return parsed.toString();
  } catch {
    return "";
  }
}

function safeHandle(value?: string) {
  return cleanPlainText(value, 80)
    .replace(/^@+/, "")
    .replace(/[^a-zA-Z0-9_.-]/g, "")
    .slice(0, 80);
}

function safeLandingTheme(value?: string) {
  return value === "spotlight" || value === "neon" || value === "minimal"
    ? value
    : "spotlight";
}

function safeAccentColor(value?: string) {
  const color = cleanPlainText(value, 16);
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : "";
}

function getPublicLandingSlug(profile: CreatorLandingProfile) {
  return cleanSlug(
    profile.username ||
      profile.creatorLinks?.kickUsername ||
      profile.creatorLinks?.twitchUsername ||
      "",
  );
}

function landingPathFor(profile: CreatorLandingProfile) {
  const publicSlug = getPublicLandingSlug(profile);
  return `/l/${encodeURIComponent(publicSlug || profile.uid)}`;
}

function platformUrl(platform: "kick" | "twitch", username?: string) {
  const clean = safeHandle(username);
  if (!clean) return "";
  return platform === "kick"
    ? `https://kick.com/${clean}`
    : `https://twitch.tv/${clean}`;
}

function initialOf(value?: string) {
  return (value || "M").charAt(0).toLocaleUpperCase("tr-TR");
}

function hexToRgb(value: string) {
  const match = value.match(/^#([0-9a-fA-F]{6})$/);
  if (!match) return "29, 155, 240";
  const hex = match[1];
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ].join(", ");
}

function hasLandingContent(landing?: CreatorLandingProfile["creatorLanding"]) {
  if (!landing) return false;
  return Boolean(
    landing.headline ||
    landing.subheadline ||
    landing.metaTitle ||
    landing.metaIconUrl ||
    landing.heroImageUrl ||
    landing.heroGalleryUrls?.some((url) => safeUrl(url)) ||
    landing.ctaUrl ||
    landing.secondaryUrl ||
    landing.sections?.some(
      (section) => section.title || section.body || section.imageUrl || section.url,
    ),
  );
}

function getLandingHeroImages(landing?: CreatorLandingProfile["creatorLanding"]) {
  if (!landing) return [];
  return Array.from(
    new Set(
      [
        safeUrl(landing.heroImageUrl),
        ...(landing.heroGalleryUrls ?? []).map((url) => safeUrl(url)),
      ].filter(Boolean),
    ),
  ).slice(0, 8);
}

function buildPlaceholderCards(profile: CreatorLandingProfile, count = 4) {
  const initial = initialOf(profile.displayName || profile.username);
  const handle =
    profile.username ||
    profile.creatorLinks?.kickUsername ||
    profile.creatorLinks?.twitchUsername ||
    "creator";
  return Array.from({ length: count }, (_item, index) => ({
    id: `placeholder-${index + 1}`,
    initial,
    label:
      index === 0 ? `@${handle.replace(/^@+/, "")}` : profile.displayName || "Creator",
  }));
}

function sanitizeLandingProfile(
  profile: CreatorLandingProfile,
): CreatorLandingProfile {
  const landing = profile.creatorLanding ?? {};
  const sections = Array.isArray(landing.sections)
    ? landing.sections
        .map((section, index) => {
          const type: "text" | "image" | "link" =
            section.type === "image" || section.type === "link" ? section.type : "text";
          return {
            id: cleanPlainText(section.id, 40) || `section-${index + 1}`,
            type,
            title: cleanPlainText(section.title, 70) || undefined,
            body: cleanPlainText(section.body, 260) || undefined,
            imageUrl: safeUrl(section.imageUrl) || undefined,
            url: safeUrl(section.url) || undefined,
            label: cleanPlainText(section.label, 36) || undefined,
          };
        })
        .filter(
          (section) => section.title || section.body || section.imageUrl || section.url,
        )
        .slice(0, 8)
    : undefined;

  return {
    ...profile,
    displayName: cleanPlainText(profile.displayName, 80) || undefined,
    username: safeHandle(profile.username) || undefined,
    about: cleanPlainText(profile.about, 180) || undefined,
    creatorLinks: {
      kickUsername: safeHandle(profile.creatorLinks?.kickUsername) || undefined,
      twitchUsername: safeHandle(profile.creatorLinks?.twitchUsername) || undefined,
      youtubeUrl: safeUrl(profile.creatorLinks?.youtubeUrl) || undefined,
      liveUrl: safeUrl(profile.creatorLinks?.liveUrl) || undefined,
    },
    socialLinks: {
      instagram: safeHandle(profile.socialLinks?.instagram) || undefined,
      x: safeHandle(profile.socialLinks?.x) || undefined,
    },
    creatorLanding: {
      enabled: landing.enabled === false ? false : true,
      show_support_feed: landing.show_support_feed === false ? false : true,
      theme: safeLandingTheme(landing.theme),
      headline: cleanPlainText(landing.headline, 90) || undefined,
      subheadline: cleanPlainText(landing.subheadline, 220) || undefined,
      metaTitle: cleanPlainText(landing.metaTitle, 70) || undefined,
      metaIconUrl: safeUrl(landing.metaIconUrl) || undefined,
      heroImageUrl: safeUrl(landing.heroImageUrl) || undefined,
      heroGalleryUrls: Array.from(
        new Set(
          (landing.heroGalleryUrls ?? [])
            .map((url) => safeUrl(url))
            .filter(Boolean),
        ),
      ).slice(0, 8),
      accentColor: safeAccentColor(landing.accentColor) || undefined,
      ctaLabel: cleanPlainText(landing.ctaLabel, 36) || undefined,
      ctaUrl: safeUrl(landing.ctaUrl) || undefined,
      secondaryLabel: cleanPlainText(landing.secondaryLabel, 36) || undefined,
      secondaryUrl: safeUrl(landing.secondaryUrl) || undefined,
      sections,
    },
  };
}

function serializeSupportActivity(doc: Record<string, unknown>): SupportActivity | null {
  const isAnonymous = doc.is_anonymous === true || doc.isAnonymous === true;
  const supporterName = isAnonymous
    ? "Anonim"
    : cleanPlainText(doc.supporter_name ?? doc.senderName ?? doc.supporterName, 80) ||
      "Meydan uyesi";
  const amountFire = Math.max(
    0,
    Math.floor(Number(doc.amount_fire ?? doc.amount ?? doc.amountFire ?? 0)),
  );
  const createdAt =
    doc.created_at instanceof Date
      ? doc.created_at
      : doc.createdAt instanceof Date
        ? doc.createdAt
        : new Date(String(doc.created_at ?? doc.createdAt ?? ""));
  if (!amountFire || Number.isNaN(createdAt.getTime())) return null;
  return {
    id: cleanPlainText(String(doc._id ?? doc.id ?? `${supporterName}:${createdAt}`), 120),
    supporterName,
    amountFire,
    message: cleanPlainText(doc.message, 120) || undefined,
    createdAt: createdAt.toISOString(),
  };
}

async function loadSupportActivities(creatorId: string) {
  if (!hasMongoConfig() || !creatorId) return [];
  try {
    const db = await getMongoDb();
    const rows = await db
      .collection("support_events")
      .find({
        $or: [
          { creator_id: creatorId },
          { postAuthorId: creatorId },
          { receiverId: creatorId },
        ],
      })
      .sort({ created_at: -1, createdAt: -1 })
      .limit(10)
      .maxTimeMS(1400)
      .toArray();
    return rows
      .map((row) => serializeSupportActivity(row as Record<string, unknown>))
      .filter((row): row is SupportActivity => Boolean(row));
  } catch {
    return [];
  }
}

function formatRelativeSupportTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 60) return "az önce";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} dk önce`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} saat önce`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} gün önce`;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

async function loadCreator(slugInput: string) {
  if (!hasMongoConfig()) return null;
  const slug = cleanSlug(slugInput);
  if (!slug) return null;
  try {
    const db = await getMongoDb();
    const profile = await db.collection<CreatorLandingProfile>("profiles").findOne(
      {
        isBanned: { $ne: true },
        $or: [
          { uid: slugInput },
          { username: slug },
          { "creatorLinks.kickUsername": slug },
          { "creatorLinks.twitchUsername": slug },
        ],
      },
      {
        projection: {
          uid: 1,
          displayName: 1,
          username: 1,
          about: 1,
          role: 1,
          influencerApprovedAt: 1,
          isAdmin: 1,
          creatorLinks: 1,
          socialLinks: 1,
          creatorLanding: 1,
        },
        maxTimeMS: 1800,
      },
    );
    return profile ? sanitizeLandingProfile(profile) : null;
  } catch {
    return null;
  }
}

function getLandingTitle(profile: CreatorLandingProfile) {
  const name = profile.displayName || profile.username || "Creator";
  return (
    profile.creatorLanding?.metaTitle ||
    profile.creatorLanding?.headline ||
    `${name} - yayın, sosyal linkler ve topluluk`
  );
}

function getLandingDescription(profile: CreatorLandingProfile) {
  const name = profile.displayName || profile.username || "Creator";
  return truncateSeoText(
    profile.creatorLanding?.subheadline ||
      profile.about ||
      `${name} için canlı yayın linkleri, sosyal medya hesapları, özel duyurular ve topluluk bağlantıları tek sayfada.`,
    168,
  );
}

function getCreatorSeoKeywords(profile: CreatorLandingProfile) {
  return Array.from(
    new Set(
      [
        profile.displayName,
        profile.username,
        profile.creatorLinks?.kickUsername,
        profile.creatorLinks?.twitchUsername,
        profile.socialLinks?.instagram,
        profile.socialLinks?.x,
        "creator landing page",
        "canli yayin",
        "kick yayinci",
        "twitch yayinci",
        "sosyal medya linkleri",
        "topluluk sayfasi",
      ]
        .map((item) => item?.trim().replace(/^@+/, ""))
        .filter(Boolean) as string[],
    ),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = await loadCreator(slug);
  const isCreator =
    profile?.role === "influencer" ||
    profile?.role === "admin" ||
    Boolean(profile?.influencerApprovedAt) ||
    Boolean(profile?.isAdmin);
  if (!profile || !isCreator) {
    return { title: { absolute: "Creator bulunamadı" } };
  }
  if (
    profile.creatorLanding?.enabled === false ||
    !hasLandingContent(profile.creatorLanding)
  ) {
    return {
      title: { absolute: "Landing page henüz oluşturulmadı" },
      description: "Bu creator özel landing page tasarımını henüz yayınlamadı.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }
  const icon = safeUrl(profile.creatorLanding?.metaIconUrl);
  const title = getLandingTitle(profile);
  const description = getLandingDescription(profile);
  const image =
    getLandingHeroImages(profile.creatorLanding)[0] ||
    icon ||
    absoluteUrl("/icon-512.png");
  const url = absoluteUrl(landingPathFor(profile));
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { absolute: title },
    applicationName: title,
    description,
    keywords: getCreatorSeoKeywords(profile),
    alternates: {
      canonical: url,
    },
    openGraph: {
      title,
      description,
      url,
      locale: "tr_TR",
      siteName: title,
      images: image ? [image] : undefined,
      type: "profile",
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    icons: icon ? { icon, shortcut: icon, apple: icon } : undefined,
  };
}

export default async function CreatorLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const profile = await loadCreator(slug);
  if (!profile) notFound();

  const isCreator =
    profile.role === "influencer" ||
    Boolean(profile.influencerApprovedAt) ||
    profile.isAdmin;
  const landing = profile.creatorLanding ?? {};
  if (!isCreator) notFound();
  const canonicalSlug = getPublicLandingSlug(profile);
  if (canonicalSlug && cleanSlug(slug) !== canonicalSlug) {
    redirect(landingPathFor(profile));
  }
  const publicHandle =
    profile.username ||
    profile.creatorLinks?.kickUsername ||
    profile.creatorLinks?.twitchUsername ||
    "";
  const publicHandleLabel = publicHandle
    ? `@${publicHandle.replace(/^@+/, "")}`
    : "Creator";
  if (landing.enabled === false || !hasLandingContent(landing)) {
    return (
      <main className="creator-landing-page creator-landing-empty">
        <section className="creator-landing-empty-card">
          <span>{initialOf(profile.displayName)}</span>
          <p className="eyebrow">{publicHandleLabel}</p>
          <h1>Özel landing page henüz oluşturulmadı.</h1>
          <p>
            {profile.displayName || "Bu creator"} sayfasını yayına almadan önce tasarım,
            görsel ve link ayarlarını tamamlayacak.
          </p>
        </section>
      </main>
    );
  }

  const kickUrl = platformUrl("kick", profile.creatorLinks?.kickUsername);
  const twitchUrl = platformUrl("twitch", profile.creatorLinks?.twitchUsername);
  const liveUrl = safeUrl(profile.creatorLinks?.liveUrl) || kickUrl || twitchUrl;
  const primaryUrl = safeUrl(landing.ctaUrl) || liveUrl;
  const secondaryUrl =
    safeUrl(landing.secondaryUrl) ||
    safeUrl(profile.creatorLinks?.youtubeUrl) ||
    (profile.socialLinks?.instagram
      ? `https://instagram.com/${profile.socialLinks.instagram.replace(/^@+/, "")}`
      : "");
  const requestedAccent = landing.accentColor ?? "";
  const accent = /^#[0-9a-fA-F]{6}$/.test(requestedAccent)
    ? requestedAccent
    : "#1d9bf0";
  const heroImages = getLandingHeroImages(landing);
  const heroImage = heroImages[0] || "";
  const placeholderCards = heroImages.length ? [] : buildPlaceholderCards(profile);
  const hasGalleryStack = heroImages.length !== 1;
  const socialLinks = [
    {
      key: "kick",
      label: "Kick",
      value: profile.creatorLinks?.kickUsername,
      href: kickUrl,
      icon: <KickIcon />,
    },
    {
      key: "twitch",
      label: "Twitch",
      value: profile.creatorLinks?.twitchUsername,
      href: twitchUrl,
      icon: <TwitchIcon />,
    },
    {
      key: "instagram",
      label: "Instagram",
      value: profile.socialLinks?.instagram
        ? `@${profile.socialLinks.instagram.replace(/^@+/, "")}`
        : "",
      href: profile.socialLinks?.instagram
        ? `https://instagram.com/${profile.socialLinks.instagram.replace(/^@+/, "")}`
        : "",
      icon: <InstagramIcon />,
    },
    {
      key: "x",
      label: "X",
      value: profile.socialLinks?.x
        ? `@${profile.socialLinks.x.replace(/^@+/, "")}`
        : "",
      href: profile.socialLinks?.x
        ? `https://x.com/${profile.socialLinks.x.replace(/^@+/, "")}`
        : "",
      icon: <XIcon />,
    },
  ].filter((item) => item.href && item.value);
  const showSupportFeed = landing.show_support_feed !== false;
  const supportActivities = showSupportFeed
    ? await loadSupportActivities(profile.uid)
    : [];
  const style = {
    "--landing-accent": accent,
    "--landing-accent-rgb": hexToRgb(accent),
    ...(heroImage ? { "--landing-image": `url("${heroImage}")` } : {}),
  } as CSSProperties;

  return (
    <main
      className={`creator-landing-page creator-landing-${landing.theme ?? "spotlight"}`}
      style={style}
    >
      <section className="creator-landing-hero">
        <div
          className={`creator-landing-media ${hasGalleryStack ? "has-gallery" : ""} ${
            heroImages.length ? "has-images" : "is-placeholder"
          }`}
          aria-hidden="true"
        >
          {heroImages.length ? (
            <div className="creator-landing-media-stack">
              {heroImages.map((image, index) => (
                <img
                  src={image}
                  alt=""
                  loading={index === 0 ? "eager" : "lazy"}
                  className={index === 0 ? "is-primary" : "is-gallery"}
                  style={{ "--media-index": index } as CSSProperties}
                  key={image}
                />
              ))}
            </div>
          ) : (
            <div className="creator-landing-media-stack">
              {placeholderCards.map((card, index) => (
                <div
                  className={`creator-landing-placeholder-card ${
                    index === 0 ? "is-primary" : "is-gallery"
                  }`}
                  key={card.id}
                >
                  <span>{card.initial}</span>
                  <small>{card.label}</small>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="creator-landing-copy">
          <p className="eyebrow">{publicHandleLabel}</p>
          <h1>{landing.headline || profile.displayName || "Canlı yayına katıl"}</h1>
          <p>
            {landing.subheadline ||
              profile.about ||
              "Yayınlar, topluluk linkleri ve özel anlar tek sayfada."}
          </p>
          <div className="creator-landing-buttons">
            {primaryUrl && (
              <a
                className="creator-landing-primary"
                href={primaryUrl}
                target="_blank"
                rel="noreferrer"
              >
                {landing.ctaLabel || "Yayına git"}
              </a>
            )}
            {secondaryUrl && (
              <a
                className="creator-landing-secondary"
                href={secondaryUrl}
                target="_blank"
                rel="noreferrer"
              >
                {landing.secondaryLabel || "Diğer link"}
              </a>
            )}
          </div>
        </div>
      </section>

      {socialLinks.length > 0 && (
        <section className="creator-landing-links" aria-label="Creator linkleri">
          {socialLinks.map((item) => (
            <a
              className={`creator-site-link ${item.key}`}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              key={item.key}
            >
              <span className="creator-landing-link-icon">{item.icon}</span>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </a>
          ))}
        </section>
      )}

      {showSupportFeed && (
        <section
          className="creator-support-feed"
          aria-label="Son destekler"
        >
          <div className="creator-support-feed-head">
            <p className="eyebrow">Fire activity</p>
            <h2>Son Destekler</h2>
          </div>
          {supportActivities.length > 0 ? (
            <div className="creator-support-feed-list">
              {supportActivities.map((event) => (
                <article className="creator-support-feed-item" key={event.id}>
                  <div>
                    <strong>
                      {event.supporterName} 🔥 x{event.amountFire} bıraktı
                    </strong>
                    {event.message && <p>{event.message}</p>}
                  </div>
                  <time dateTime={event.createdAt}>
                    {formatRelativeSupportTime(event.createdAt)}
                  </time>
                </article>
              ))}
            </div>
          ) : (
            <p className="creator-support-feed-empty">
              Henüz Fire bırakılmadı. İlk destekçi sen ol 🔥
            </p>
          )}
        </section>
      )}

      {Boolean(landing.sections?.length) && (
        <section className="creator-landing-sections" aria-label="Creator alanları">
          {landing.sections?.map((section) => {
            const sectionImage = safeUrl(section.imageUrl);
            const sectionUrl = safeUrl(section.url);
            return (
              <article
                className={`creator-landing-section ${section.type}`}
                key={section.id}
              >
                {sectionImage && (
                  <img src={sectionImage} alt={section.title ?? ""} loading="lazy" />
                )}
                <div>
                  {section.title && <h2>{section.title}</h2>}
                  {section.body && <p>{section.body}</p>}
                  {sectionUrl && (
                    <a href={sectionUrl} target="_blank" rel="noreferrer">
                      {section.label || "Aç"}
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
