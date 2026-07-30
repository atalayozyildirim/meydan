import type { NextConfig } from "next";
import path from "node:path";

const globalThisCspSafePath = path.join(process.cwd(), "lib/globalThisCspSafe.ts");
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://www.googletagmanager.com https://www.google-analytics.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://challenges.cloudflare.com https://static.cloudflareinsights.com https://ajax.cloudflare.com https://apis.google.com https://atalay-b6d01.firebaseapp.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: https://cloudflareinsights.com https://*.cloudflareinsights.com https://challenges.cloudflare.com ws: wss:",
  "worker-src 'self' blob:",
  "frame-src https://www.youtube.com https://open.spotify.com https://player.twitch.tv https://kick.com https://www.google.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://challenges.cloudflare.com https://apis.google.com https://atalay-b6d01.firebaseapp.com",
  "media-src 'self' blob: https:",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  turbopack: {
    resolveAlias: {
      "decimal.js-light": "decimal.js-light/decimal.mjs",
      "es-toolkit/dist/_internal/globalThis": globalThisCspSafePath,
      "es-toolkit/dist/_internal/globalThis.js": globalThisCspSafePath,
      "es-toolkit/dist/_internal/globalThis.mjs": globalThisCspSafePath,
    },
  },
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "decimal.js-light": "decimal.js-light/decimal.mjs",
      "es-toolkit/dist/_internal/globalThis": globalThisCspSafePath,
      "es-toolkit/dist/_internal/globalThis.js": globalThisCspSafePath,
      "es-toolkit/dist/_internal/globalThis.mjs": globalThisCspSafePath,
    };
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "credentialless",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
