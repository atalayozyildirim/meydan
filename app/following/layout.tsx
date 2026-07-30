import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateSeoMetadata } from "../../lib/seo/seo";

export const metadata: Metadata = generateSeoMetadata({
  title: "Takip Ettiklerim",
  description: "Meydan'da takip ettiğin profilleri ve creatorlari tek yerde gör.",
  path: "/following",
  noIndex: true,
});

export default function FollowingLayout({ children }: { children: ReactNode }) {
  return children;
}
