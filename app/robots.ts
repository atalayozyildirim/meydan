import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://meydan.world";

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/feed",
          "/feed/",
          "/users/",
          "/",
          "/privacy",
          "/terms",
          "/license",
          "/help",
          "/store",
          "/live-links",
        ],
        disallow: ["/admin", "/api/", "/profile", "/notifications"],
      },
      {
        userAgent: "Mediapartners-Google",
        allow: "/",
      },
      {
        userAgent: "AdsBot-Google",
        allow: "/",
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
