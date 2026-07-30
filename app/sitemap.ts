import type { MetadataRoute } from "next";
import { absoluteUrl } from "../lib/seo/seo";
import { listSitemapFeedPosts, listSitemapProfiles } from "../lib/seo/seoData";

const staticRoutes: Array<{
  path: string;
  priority: number;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
}> = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/feed", priority: 1, changeFrequency: "hourly" },
  { path: "/leaderboard", priority: 0.75, changeFrequency: "daily" },
  { path: "/store", priority: 0.7, changeFrequency: "weekly" },
  { path: "/live-links", priority: 0.7, changeFrequency: "daily" },
  { path: "/sponsorship", priority: 0.55, changeFrequency: "monthly" },
  { path: "/help", priority: 0.45, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.25, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.25, changeFrequency: "yearly" },
  { path: "/license", priority: 0.2, changeFrequency: "yearly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [posts, profiles] = await Promise.all([
    listSitemapFeedPosts().catch(() => []),
    listSitemapProfiles().catch(() => []),
  ]);

  return [
    ...staticRoutes.map((route) => ({
      url: absoluteUrl(route.path),
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...posts
      .filter((post) => post._id)
      .map((post) => ({
        url: absoluteUrl(`/feed/${post._id!.toString()}`),
        lastModified: post.updatedAt ?? post.createdAt ?? now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ...profiles.map((profile) => ({
      url: absoluteUrl(
        profile.username ? `/${profile.username}` : `/users/${profile.uid}`,
      ),
      lastModified: profile.updatedAt ?? profile.createdAt ?? now,
      changeFrequency: "weekly" as const,
      priority: 0.55,
    })),
  ];
}
