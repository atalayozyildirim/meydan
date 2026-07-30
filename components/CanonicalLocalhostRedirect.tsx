"use client";

import { useEffect } from "react";

export default function CanonicalLocalhostRedirect() {
  useEffect(() => {
    if (window.location.hostname !== "0.0.0.0") return;
    const nextUrl = new URL(window.location.href);
    nextUrl.hostname = "localhost";
    window.location.replace(nextUrl.toString());
  }, []);

  return null;
}
