import type { DashboardDailyMetric, DashboardEvent } from "./dashboard.types";

const DAY_MS = 24 * 60 * 60 * 1000;

export function serializeDate(value: unknown) {
  return value instanceof Date ? value.toISOString() : value;
}

export function serializeDoc<T extends Record<string, unknown>>(doc: T) {
  return {
    ...doc,
    id: doc._id?.toString() ?? doc.id,
    _id: undefined,
    createdAt: serializeDate(doc.createdAt),
    updatedAt: serializeDate(doc.updatedAt),
  };
}

export function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function emptyDailyMetrics(days: number): DashboardDailyMetric[] {
  return Array.from({ length: days }, (_item, index) => {
    const date = new Date(Date.now() - (days - 1 - index) * DAY_MS);
    return {
      date: dayKey(date),
      chatMessages: 0,
      commands: 0,
      capturedLinks: 0,
      supportAmount: 0,
      fireAmount: 0,
    };
  });
}

export function dailyCountsFromItems(
  items: DashboardEvent[],
  days: number,
  predicate: (item: DashboardEvent) => boolean = () => true,
) {
  const rows = emptyDailyMetrics(days).map((item) => ({
    _id: item.date,
    total: 0,
  }));
  const byDate = new Map(rows.map((row) => [row._id, row]));
  items.forEach((item) => {
    if (!predicate(item)) return;
    const date =
      item.createdAt instanceof Date
        ? item.createdAt
        : new Date(String(item.createdAt ?? ""));
    const target = byDate.get(dayKey(date));
    if (target && !Number.isNaN(date.getTime())) target.total += 1;
  });
  return rows;
}

export function hasUrl(value: unknown) {
  return typeof value === "string" && /https?:\/\/[^\s<>"')]+/i.test(value);
}
