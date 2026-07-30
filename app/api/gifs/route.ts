import { NextResponse } from "next/server";
import {
  filterGifCatalog,
  getSafeGifUrl,
  type GifItem,
} from "../../../util/scripts/gifCatalog";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../lib/security";

function cleanText(value: unknown, maxLength = 120) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function cleanLimit(value: string | null) {
  const limit = Number(value ?? 50);
  if (!Number.isFinite(limit)) return 50;
  return Math.min(50, Math.max(12, Math.round(limit)));
}

function normalizeGifItem(item: GifItem) {
  return {
    ...item,
    url: getSafeGifUrl(item.url),
  };
}

function encodeCursor(provider: string, value: string | number) {
  return `${provider}:${encodeURIComponent(String(value))}`;
}

function parseCursor(value: string) {
  const [provider, ...rest] = value.split(":");
  return {
    provider,
    value: decodeURIComponent(rest.join(":")),
  };
}

type GifSearchResult = {
  gifs: GifItem[];
  nextCursor: string | null;
};

async function searchGiphy(
  query: string,
  limit: number,
  cursorValue?: string,
): Promise<GifSearchResult | null> {
  const apiKey = cleanText(process.env.GIPHY_API_KEY, 200);
  if (!apiKey) return null;
  const offset = Math.max(0, Number(cursorValue ?? 0) || 0);

  const endpoint = query
    ? "https://api.giphy.com/v1/gifs/search"
    : "https://api.giphy.com/v1/gifs/trending";
  const params = new URLSearchParams({
    api_key: apiKey,
    limit: String(limit),
    rating: "pg-13",
    offset: String(offset),
  });
  if (query) {
    params.set("q", query);
    params.set("lang", "tr");
  }

  const response = await fetch(`${endpoint}?${params.toString()}`, {
    next: { revalidate: 60 },
  });
  if (!response.ok) throw new Error("giphy-failed");
  const payload = (await response.json()) as {
    data?: Array<{
      id?: string;
      title?: string;
      slug?: string;
      images?: {
        fixed_width?: { url?: string };
        fixed_width_small?: { url?: string };
        preview_gif?: { url?: string };
        original?: { url?: string };
      };
    }>;
    pagination?: {
      total_count?: number;
      count?: number;
      offset?: number;
    };
  };

  const gifs = (payload.data ?? [])
    .map((item) =>
      normalizeGifItem({
        id: `giphy-${item.id || item.slug || Math.random().toString(36).slice(2)}`,
        label: cleanText(item.title, 60) || "GIF",
        tags: [],
        url:
          item.images?.fixed_width?.url ??
          item.images?.fixed_width_small?.url ??
          item.images?.preview_gif?.url ??
          item.images?.original?.url ??
          "",
      }),
    )
    .filter((item) => item.url);
  const pagination = payload.pagination;
  const currentOffset = pagination?.offset ?? offset;
  const count = pagination?.count ?? gifs.length;
  const total = pagination?.total_count ?? currentOffset + count;
  const nextOffset = currentOffset + count;
  const providerMaxOffset = query ? 4999 : 499;
  return {
    gifs,
    nextCursor:
      count > 0 && nextOffset < total && nextOffset <= providerMaxOffset
        ? encodeCursor("giphy", nextOffset)
        : null,
  };
}

async function searchTenor(
  query: string,
  limit: number,
  cursorValue?: string,
): Promise<GifSearchResult | null> {
  const apiKey = cleanText(process.env.TENOR_API_KEY, 200);
  if (!apiKey) return null;

  const endpoint = query
    ? "https://tenor.googleapis.com/v2/search"
    : "https://tenor.googleapis.com/v2/featured";
  const params = new URLSearchParams({
    key: apiKey,
    limit: String(limit),
    media_filter: "gif,tinygif",
    contentfilter: "medium",
    locale: "tr_TR",
  });
  if (query) params.set("q", query);
  if (cursorValue) params.set("pos", cursorValue);

  const response = await fetch(`${endpoint}?${params.toString()}`, {
    next: { revalidate: 60 },
  });
  if (!response.ok) throw new Error("tenor-failed");
  const payload = (await response.json()) as {
    results?: Array<{
      id?: string;
      content_description?: string;
      tags?: string[];
      media_formats?: {
        gif?: { url?: string };
        tinygif?: { url?: string };
      };
    }>;
    next?: string;
  };

  const gifs = (payload.results ?? [])
    .map((item) =>
      normalizeGifItem({
        id: `tenor-${item.id || Math.random().toString(36).slice(2)}`,
        label: cleanText(item.content_description, 60) || "GIF",
        tags: item.tags ?? [],
        url: item.media_formats?.gif?.url ?? item.media_formats?.tinygif?.url ?? "",
      }),
    )
    .filter((item) => item.url);
  return {
    gifs,
    nextCursor:
      payload.next && payload.next !== "0" ? encodeCursor("tenor", payload.next) : null,
  };
}

function searchFallback(
  query: string,
  limit: number,
  cursorValue?: string,
): GifSearchResult {
  const offset = Math.max(0, Number(cursorValue ?? 0) || 0);
  const gifs = filterGifCatalog(query);
  const nextOffset = offset + limit;
  return {
    gifs: gifs.slice(offset, nextOffset),
    nextCursor: nextOffset < gifs.length ? encodeCursor("fallback", nextOffset) : null,
  };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = cleanText(params.get("query"), 80);
  const limit = cleanLimit(params.get("limit"));
  const cursor = cleanText(params.get("cursor"), 300);
  const parsedCursor = cursor ? parseCursor(cursor) : null;

  const securityResponse = rejectSuspiciousRequest(request, {
    query,
    limit,
    cursor,
  });
  if (securityResponse) return securityResponse;

  const rateLimited = checkRateLimit({
    key: `gif-search:${getClientIp(request)}`,
    limit: 90,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const providers = parsedCursor
    ? ([
        [
          parsedCursor.provider,
          parsedCursor.provider === "giphy"
            ? searchGiphy
            : parsedCursor.provider === "tenor"
              ? searchTenor
              : null,
        ],
      ] as const)
    : ([
        ["giphy", searchGiphy],
        ["tenor", searchTenor],
      ] as const);
  for (const [provider, searchProvider] of providers) {
    if (!searchProvider) continue;
    try {
      const providerResults = await searchProvider(
        query,
        limit,
        parsedCursor?.provider === provider ? parsedCursor.value : undefined,
      );
      if (providerResults?.gifs.length) {
        return NextResponse.json({
          configured: true,
          provider,
          gifs: providerResults.gifs,
          nextCursor: providerResults.nextCursor,
          hasMore: Boolean(providerResults.nextCursor),
        });
      }
    } catch {
      // Siradaki provider denenir; hepsi dusunce statik fallback devam eder.
    }
  }

  const fallback = searchFallback(
    query,
    limit,
    parsedCursor?.provider === "fallback" ? parsedCursor.value : undefined,
  );
  return NextResponse.json({
    configured: false,
    provider: "fallback",
    gifs: fallback.gifs,
    nextCursor: fallback.nextCursor,
    hasMore: Boolean(fallback.nextCursor),
  });
}
