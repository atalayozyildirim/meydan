export function proxiedImageUrl(value: unknown) {
  if (typeof value !== "string") return "";
  const imageUrl = value.trim();
  if (!imageUrl) return "";
  return unwrapImageProxyUrl(imageUrl);
}

function unwrapImageProxyUrl(value: string) {
  if (!value.startsWith("/api/uploads?url=")) return value;
  try {
    const url = new URL(value, "https://meydan.local");
    return url.searchParams.get("url") ?? value;
  } catch {
    return value;
  }
}
