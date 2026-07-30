import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateSeoMetadata, truncateSeoText } from "../../../lib/seo/seo";
import { getProfileSeo } from "../../../lib/seo/seoData";

type UserLayoutProps = {
  children: ReactNode;
  params: Promise<{ uid: string }>;
};

export async function generateMetadata({ params }: UserLayoutProps): Promise<Metadata> {
  const { uid } = await params;
  const profile = await getProfileSeo(uid).catch(() => null);

  if (!profile || profile.isBanned) {
    return generateSeoMetadata({
      title: "Profil",
      description: "Meydan kullanıcı profili.",
      path: `/users/${uid}`,
      noIndex: true,
    });
  }

  const displayName = profile.displayName || profile.username || "Meydan üyesi";
  const handle = profile.username ? `@${profile.username}` : "";
  const roleLabel = profile.role === "influencer" ? "creator" : "üye";
  const description = truncateSeoText(
    profile.about ||
      `${displayName} ${handle} Meydan profilinde paylaşımlarını, topluluklarını ve Fire desteklerini gör.`,
    165,
  );

  return generateSeoMetadata({
    title: `${displayName}${handle ? ` (${handle})` : ""}`,
    description,
    path: profile.username ? `/${profile.username}` : `/users/${uid}`,
    keywords: [displayName, handle, `Meydan ${roleLabel}`, "profil"].filter(Boolean),
    image: profile.photoURL || "/icon-512.png",
    imageAlt: `${displayName} Meydan profili`,
    type: "profile",
  });
}

export default function UserLayout({ children }: UserLayoutProps) {
  return children;
}
