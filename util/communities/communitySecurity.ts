const COMMUNITY_ID_MAX_LENGTH = 80;
const COMMUNITY_ID_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,78}[a-z0-9])?$/;

export function normalizeCommunityId(
  value: unknown,
  options: { allowDiscover?: boolean } = {},
) {
  if (typeof value !== "string") return "";
  const normalized = value.trim().toLocaleLowerCase("en-US").slice(0, 120);
  if (options.allowDiscover && normalized === "discover") return "discover";
  if (normalized.length > COMMUNITY_ID_MAX_LENGTH) return "";
  return COMMUNITY_ID_PATTERN.test(normalized) ? normalized : "";
}

export function isSafeCommunityId(value: unknown) {
  return Boolean(normalizeCommunityId(value));
}
