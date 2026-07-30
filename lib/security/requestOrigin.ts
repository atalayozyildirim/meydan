function configuredPublicOrigin() {
  const candidates = [
    process.env.PLATFORM_OAUTH_BASE_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
  ];

  for (const value of candidates) {
    const trimmed = value?.trim();
    if (!trimmed || trimmed.includes("example.com")) continue;
    try {
      return new URL(trimmed).origin;
    } catch {
      continue;
    }
  }

  return "";
}

function headerValue(value: string | null) {
  return value?.split(",")[0]?.trim() ?? "";
}

function isLoopbackHost(host: string) {
  return /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::|$)/i.test(host);
}

function originFromForwardedHeaders(request: Request) {
  const host = headerValue(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
  );
  if (!host) return "";
  const proto =
    headerValue(request.headers.get("x-forwarded-proto")) ||
    (isLoopbackHost(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export function publicOriginFromRequest(request: Request) {
  const configured = configuredPublicOrigin();
  const forwardedOrigin = originFromForwardedHeaders(request);
  if (configured && process.env.NODE_ENV === "production") {
    return configured;
  }
  if (forwardedOrigin && !isLoopbackHost(new URL(forwardedOrigin).host)) {
    return forwardedOrigin;
  }

  if (configured) {
    if (process.env.NODE_ENV !== "production" && forwardedOrigin) {
      return forwardedOrigin;
    }
    return configured;
  }

  if (forwardedOrigin) return forwardedOrigin;

  const url = new URL(request.url);
  if (url.hostname === "0.0.0.0") url.hostname = "localhost";
  return url.origin;
}
