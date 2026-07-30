import { dayKey } from "./helpers";
import type { MeydanFirePayload } from "./types";

export function buildMeydanFireAnalytics(input: {
  windowDays?: number;
  receivedFire: number;
  supportReceived: number;
  dailyFire: Array<{ _id: string; total: number }>;
  dailySupport: Array<{ _id: string; total: number }>;
}): MeydanFirePayload {
  const days = input.windowDays ?? 7;
  const daily = Array.from({ length: days }, (_item, index) => {
    const date = new Date(Date.now() - (days - 1 - index) * 24 * 60 * 60 * 1000);
    return { date: dayKey(date), fireAmount: 0, supportAmount: 0 };
  });
  const byDate = new Map(daily.map((row) => [row.date, row]));

  input.dailyFire.forEach((row) => {
    const target = byDate.get(row._id);
    if (target) target.fireAmount = row.total ?? 0;
  });
  input.dailySupport.forEach((row) => {
    const target = byDate.get(row._id);
    if (target) target.supportAmount = row.total ?? 0;
  });

  return {
    windowDays: days,
    receivedFire: input.receivedFire,
    supportReceived: input.supportReceived,
    grossTotal: input.receivedFire + input.supportReceived,
    daily,
  };
}
