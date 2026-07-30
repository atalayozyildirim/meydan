"use client";

function isLocalHostname(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function withChannel(rawUrl: string, channel: string) {
  const url = new URL(rawUrl);
  url.searchParams.set("channel", channel);
  return url.toString();
}

export function getMatchSocketUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_WS_URL?.trim();
  if (configuredUrl) return withChannel(configuredUrl, "match");

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const url = new URL(`${protocol}//${window.location.host}/ws`);
  if (isLocalHostname(window.location.hostname)) {
    url.port = process.env.NEXT_PUBLIC_WS_PORT?.trim() || "3001";
  }
  url.searchParams.set("channel", "match");
  return url.toString();
}
