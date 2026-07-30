"use client";

import type { ReactNode } from "react";
import AppNav from "../AppNav";
import ProtectedRoute from "../ProtectedRoute";

export default function StudioLayout({
  children,
  requireAuth = true,
}: {
  children: ReactNode;
  requireAuth?: boolean;
}) {
  return (
    <ProtectedRoute requireAuth={requireAuth}>
      <main className="studio-shell">
        <AppNav />
        <div className="studio-workspace">{children}</div>
      </main>
    </ProtectedRoute>
  );
}
