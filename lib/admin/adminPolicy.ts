export const OWNER_ADMIN_EMAIL = "atalayozyildirim@gmail.com";

export function normalizeAdminEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isOwnerAdminEmail(value: unknown) {
  return normalizeAdminEmail(value) === OWNER_ADMIN_EMAIL;
}

export function stripReservedAdminBadges(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .filter((item) => item !== "admin");
}
