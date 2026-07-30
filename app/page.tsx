import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appName, generateSeoMetadata } from "@/lib/seo/seo";
import HomePageView from "./HomePageView";

export const metadata: Metadata = generateSeoMetadata({
  title: "Meydan",
  description:
    "Meydan; gündemi, creator paylaşımlarını, toplulukları, canlı yayın araçlarını ve Fire desteğini tek sosyal akışta birleştiren platformdur.",
  path: "/",
  keywords: [
    "Meydan",
    "sosyal akış",
    "creator",
    "topluluk",
    "canlı yayın",
    "Fire desteği",
    "Kick",
    "Twitch",
  ],
});

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const code = typeof params?.code === "string" ? params.code : "";
  const state = typeof params?.state === "string" ? params.state : "";
  if (code && state) {
    redirect(
      `/api/platform-connections/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`,
    );
  }

  return <HomePageView appName={appName} />;
}
