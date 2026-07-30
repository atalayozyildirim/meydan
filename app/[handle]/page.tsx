import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMongoDb, hasMongoConfig } from "../../lib/db/mongodb";
import { generateSeoMetadata, truncateSeoText } from "../../lib/seo/seo";
import { getProfileSeoByUsername } from "../../lib/seo/seoData";
import { normalizeUsername } from "../../lib/profile/username";
import { localProfiles, type SocialProfile } from "../api/profiles/profileRouteUtils";
import { PublicUserPageClient } from "../users/[uid]/PublicUserPageClient";

type UsernameRouteProps = {
  params: Promise<{ handle: string }>;
};

export async function generateMetadata({
  params,
}: UsernameRouteProps): Promise<Metadata> {
  const { handle } = await params;
  const username = normalizeUsername(handle);
  const profile = await getProfileSeoByUsername(username).catch(() => null);
  if (!profile) {
    return generateSeoMetadata({
      title: "Sayfa bulunamadı",
      description: "Aradığın Meydan profili bulunamadı.",
      path: `/${username || handle}`,
      noIndex: true,
    });
  }

  const displayName = profile.displayName || profile.username || "Meydan üyesi";
  const description = truncateSeoText(
    profile.about ||
      `${displayName}, Meydan'da paylaşımlarını, topluluklarını ve Fire desteklerini bir araya getiriyor.`,
    165,
  );

  return generateSeoMetadata({
    title: `${displayName}${profile.username ? ` (@${profile.username})` : ""}`,
    description,
    path: profile.username ? `/${profile.username}` : `/${username}`,
    keywords: [displayName, "Meydan profil", "creator", "topluluk"],
    image: profile.photoURL || "/icon-512.png",
    imageAlt: `${displayName} Meydan profili`,
    type: "profile",
  });
}

export default async function UsernameRoute({ params }: UsernameRouteProps) {
  const { handle } = await params;
  const username = normalizeUsername(handle);
  if (!username) notFound();

  if (!hasMongoConfig()) {
    const profile = Array.from(localProfiles.values()).find(
      (item) => item.username === username,
    );
    if (!profile?.uid) notFound();
    return <PublicUserPageClient uid={profile.uid} />;
  }

  const db = await getMongoDb();
  const profile = await db.collection<SocialProfile>("profiles").findOne(
    { username },
    {
      projection: { uid: 1 },
      maxTimeMS: 1800,
    },
  );

  if (!profile?.uid) notFound();
  return <PublicUserPageClient uid={profile.uid} />;
}
