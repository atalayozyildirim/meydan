import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateSeoMetadata } from "../../lib/seo/seo";

export const metadata: Metadata = generateSeoMetadata({
  title: "Leaderboard",
  description:
    "Meydan'da öne çıkan creatorları, Fire desteğini ve topluluk hareketini gör.",
  path: "/leaderboard",
  keywords: ["Meydan leaderboard", "Fire sıralaması", "creator sıralaması"],
});

export default function LeaderboardLayout({ children }: { children: ReactNode }) {
  return children;
}
