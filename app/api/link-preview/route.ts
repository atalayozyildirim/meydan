import { NextResponse } from "next/server";

const PRIVATE_HOST_RE = /^(localhost|127\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.|192\.168\.|0\.|::1)/i;

function clean(value: unknown, max = 220) {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max)
    : "";
}

function pickMeta(html: string, names: string[]) {
  for (const name of names) {
    const re = new RegExp(
      `<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["'][^>]*>`,
      "i",
    );
    const match = html.match(re);
    if (match?.[1]) return clean(match[1], 300);
  }
  return "";
}

function absolutize(value: string, base: URL) {
  if (!value) return "";
  try {
    return new URL(value, base).toString();
  } catch {
    return "";
  }
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url") ?? "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return NextResponse.json({ error: "Geçerli URL gerekli." }, { status: 400 });
  }
  if (!["http:", "https:"].includes(target.protocol) || PRIVATE_HOST_RE.test(target.hostname)) {
    return NextResponse.json({ error: "Bu URL önizlenemez." }, { status: 400 });
  }

  const response = await fetch(target, {
    headers: { "User-Agent": "MeydanLinkPreview/1.0", Accept: "text/html" },
    signal: AbortSignal.timeout(2500),
    cache: "no-store",
  }).catch(() => null);
  const contentType = response?.headers.get("content-type") ?? "";
  if (!response?.ok || !contentType.includes("text/html")) {
    return NextResponse.json({ url: target.toString(), title: target.hostname });
  }
  const html = (await response.text()).slice(0, 180_000);
  const title =
    pickMeta(html, ["og:title", "twitter:title"]) ||
    clean(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1], 160) ||
    target.hostname;
  const description = pickMeta(html, ["og:description", "description", "twitter:description"]);
  const image = absolutize(pickMeta(html, ["og:image", "twitter:image"]), target);
  return NextResponse.json({
    url: target.toString(),
    host: target.hostname.replace(/^www\./, ""),
    title,
    description,
    image,
  });
}
