import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateSeoMetadata } from "../../lib/seo/seo";

export const metadata: Metadata = generateSeoMetadata({
  title: "Feed",
  description:
    "Meydan Feed'de creator paylaşımlarını, topluluk sohbetlerini ve canlı sosyal akışı keşfet.",
  path: "/feed",
  image: "/api/og/feed",
  imageAlt: "Meydan Feed ön izlemesi",
  keywords: ["Meydan Feed", "creator paylaşımları", "topluluk akışı", "sosyal akış"],
});

export default function FeedLayout({ children }: { children: ReactNode }) {
  return children;
}
