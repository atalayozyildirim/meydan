import type { Metadata } from "next";

const siteName = "Meydan";
const defaultDescription =
  "Meydan, yayıncılar ve topluluklar için canlı sosyal akış, profil, Fire desteği ve creator gelir araçları sunan sosyal platformdur.";
const defaultSocialImage = "/api/og/feed";
const adsenseClient = "";

const defaultKeywords = [
  "Meydan",
  "Meydan World",
  "sosyal ağ",
  "sosyal akış",
  "kick",
  "twitch",
  "topluluk",
  "creator",
  "yayıncı",
  "Fire desteği",
];

export function getSiteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL || "";
}

export function absoluteUrl(path = "/") {
  return new URL(path, getSiteUrl()).toString();
}

export function truncateSeoText(value: string, maxLength = 155) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trim()}…`;
}

export function generateSeoMetadata({
  title,
  description = defaultDescription,
  path = "/",
  keywords = [],
  image = defaultSocialImage,
  imageAlt = siteName,
  type = "website",
  publishedTime,
  authors,
  noIndex = false,
}: {
  title?: string;
  description?: string;
  path?: string;
  keywords?: string[];
  image?: string;
  imageAlt?: string;
  type?: "website" | "article" | "profile";
  publishedTime?: string;
  authors?: string[];
  noIndex?: boolean;
} = {}): Metadata {
  const baseUrl = getSiteUrl();
  const url = new URL(path, baseUrl);
  const pageTitle = title || siteName;
  const imageUrl = new URL(image || defaultSocialImage, baseUrl).toString();
  const normalizedDescription = truncateSeoText(description, 170);
  const metadataTitle: Metadata["title"] = title || siteName;

  return {
    metadataBase: new URL(baseUrl),
    title: metadataTitle,
    applicationName: siteName,
    description: normalizedDescription,
    keywords: [...defaultKeywords, ...keywords],
    alternates: {
      canonical: url.toString(),
    },
    other: {
      "google-adsense-account": adsenseClient,
    },
    openGraph: {
      type,
      locale: "tr_TR",
      siteName,
      title: pageTitle,
      description: normalizedDescription,
      url: url.toString(),
      images: [
        {
          url: imageUrl,
          alt: imageAlt,
          width: 1200,
          height: 630,
        },
      ],
      ...(type === "article" && publishedTime
        ? { publishedTime, authors }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: normalizedDescription,
      images: [
        {
          url: imageUrl,
          alt: imageAlt,
          width: 1200,
          height: 630,
        },
      ],
    },
    robots: {
      index: !noIndex,
      follow: !noIndex,
      googleBot: {
        index: !noIndex,
        follow: !noIndex,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    icons: {
      icon: [
        { url: "/favicon.ico" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: "/apple-touch-icon.png",
    },
  };
}

export const appName = siteName;
