import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateSeoMetadata } from "../../lib/seo/seo";

export const metadata: Metadata = generateSeoMetadata({
  title: "Cüzdan",
  description:
    "Meydan Cüzdan'da Fire bakiyeni, rozetlerini ve creator desteklerini yönet.",
  path: "/store",
  keywords: ["Meydan cüzdan", "Fire", "creator destek"],
});

export default function StoreLayout({ children }: { children: ReactNode }) {
  return children;
}
