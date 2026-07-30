export type BadgeDefinition = {
  id: string;
  name: string;
  price?: string;
  amountMinor?: number;
  currency?: string;
  tone:
    | "gold"
    | "mint"
    | "rose"
    | "blue"
    | "violet"
    | "cyan"
    | "lime"
    | "amber"
    | "slate"
    | "admin";
};

export const paidBadges = [
  {
    id: "muhtesem-alevi",
    name: "Muhteşem Alevi",
    price: "₺299",
    amountMinor: 29900,
    currency: "TRY",
    tone: "gold",
  },
  {
    id: "tam-alevi",
    name: "Tam Alevi",
    price: "₺149",
    amountMinor: 14900,
    currency: "TRY",
    tone: "mint",
  },
] as const;

export type PaidBadgeId = (typeof paidBadges)[number]["id"];
export type BadgeId = string;

export const systemBadges = [
  { id: "alevi", name: "Alevi Onayli", tone: "blue" },
  { id: "admin", name: "Admin", tone: "admin" },
] as const;

function titleizeBadgeId(id: string) {
  return id
    .replace(/^custom-/, "")
    .replace(/^community-/, "")
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase("tr-TR") + part.slice(1))
    .join(" ");
}

export function getBadgeName(id?: string, extraBadges: BadgeDefinition[] = []) {
  if (!id) return "";
  return (
    [...systemBadges, ...paidBadges, ...extraBadges].find((badge) => badge.id === id)
      ?.name ?? titleizeBadgeId(id)
  );
}

export function getBadgeToneClass(
  id?: string,
  extraBadges: BadgeDefinition[] = [],
) {
  if (!id) return "blue";
  return (
    [...systemBadges, ...paidBadges, ...extraBadges].find((badge) => badge.id === id)
      ?.tone ?? "blue"
  );
}

export function normalizeBadgeIds(
  ...sources: Array<string | string[] | null | undefined>
) {
  const seen = new Set<string>();
  const badges: string[] = [];

  for (const source of sources) {
    const values = Array.isArray(source) ? source : source ? [source] : [];
    for (const value of values) {
      const badge = value.trim();
      if (!badge || seen.has(badge)) continue;
      seen.add(badge);
      badges.push(badge);
    }
  }

  return badges;
}
