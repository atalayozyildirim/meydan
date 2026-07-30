import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateSeoMetadata, truncateSeoText } from "../../../lib/seo/seo";
import { getFeedPostSeo } from "../../../lib/seo/seoData";

type FeedDetailLayoutProps = {
  children: ReactNode;
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: FeedDetailLayoutProps): Promise<Metadata> {
  const { id } = await params;
  const post = await getFeedPostSeo(id).catch(() => null);

  if (!post) {
    return generateSeoMetadata({
      title: "Paylaşım",
      description: "Meydan'da paylaşılan sosyal akış gönderisi.",
      path: `/feed/${id}`,
      noIndex: true,
    });
  }

  const authorName = post.authorName || "Meydan üyesi";
  const text = post.text?.trim() || "Meydan'da paylaşılan gönderi";
  const description = truncateSeoText(`${authorName}: ${text}`, 165);

  return generateSeoMetadata({
    title: `${authorName} paylaşımı`,
    description,
    path: `/feed/${id}`,
    keywords: [authorName, "Meydan Feed", "paylaşım"],
    image: post.imageUrl || "/icon-512.png",
    imageAlt: description,
    type: "article",
    publishedTime: post.createdAt?.toISOString(),
    authors: [authorName],
  });
}

export default function FeedDetailLayout({ children }: FeedDetailLayoutProps) {
  return children;
}
