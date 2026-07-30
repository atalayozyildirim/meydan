import { NextResponse,type NextRequest } from "next/server";

const STATIC_FILE = /\.(.*)$/;
const VPN_CACHE = new Map<string, { blocked: boolean; resetAt: number }>();

function getClientIp(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    forwarded ||
    ""
  );
}

function isPrivateIp(ip: string) {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
  );
}

async function isVpnIp(request: NextRequest, ip: string) {
  if (process.env.VPN_BLOCK_ENABLED !== "true") return false;
  if (!ip || (isPrivateIp(ip) && process.env.VPN_ALLOW_PRIVATE_IPS !== "false")) {
    return false;
  }

  const headerSignal =
    request.headers.get("x-vpn-detected") === "1" ||
    request.headers.get("cf-threat-score") === "100";
  if (headerSignal) return true;

  const cached = VPN_CACHE.get(ip);
  if (cached && cached.resetAt > Date.now()) return cached.blocked;

  const apiUrl = process.env.VPN_DETECTION_API_URL;
  if (!apiUrl) return false;

  try {
    const url = new URL(apiUrl);
    url.searchParams.set("ip", ip);
    const response = await fetch(url, { cache: "no-store" });
    const data = (await response.json().catch(() => null)) as
      | { vpn?: boolean; proxy?: boolean; tor?: boolean; hosting?: boolean }
      | null;
    const blocked = Boolean(data?.vpn || data?.proxy || data?.tor || data?.hosting);
    VPN_CACHE.set(ip, { blocked, resetAt: Date.now() + 15 * 60_000 });
    return blocked;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/monetization/webhook") ||
    pathname.startsWith("/vpn-blocked") ||
    STATIC_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const ip = getClientIp(request);
  if (await isVpnIp(request, ip)) {
    const secret = process.env.SECURITY_EVENT_SECRET;
    if (secret) {
      await fetch(new URL("/api/security/events", request.url), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-security-event-secret": secret,
        },
        body: JSON.stringify({
          type: "vpn_block",
          ip,
          path: request.nextUrl.pathname,
          reason: "vpn_proxy_tor_or_hosting",
        }),
      }).catch(() => null);
    }
    const url = request.nextUrl.clone();
    url.pathname = "/vpn-blocked";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
