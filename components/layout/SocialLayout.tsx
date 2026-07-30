"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import AppNav from "../AppNav";
import ProtectedRoute from "../ProtectedRoute";

const LiveFeedRail = dynamic(() => import("../feed/LiveFeedRail"), {
  ssr: false,
});

export default function SocialLayout({
  children,
  requireAuth = true,
  requireVerified = true,
  showRail = true,
}: {
  children: ReactNode;
  requireAuth?: boolean;
  requireVerified?: boolean;
  showRail?: boolean;
}) {
  return (
    <ProtectedRoute requireAuth={requireAuth} requireVerified={requireVerified}>
      <main className="social-shell">
        <AppNav />
        {children}
        {showRail && <LiveFeedRail />}
      </main>
    </ProtectedRoute>
  );
}
