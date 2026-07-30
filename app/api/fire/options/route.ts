import { NextResponse } from "next/server";
import { cacheJson } from "../../../../lib/cache/redis";
import {
  defaultSupportPresets,
  getMonetizationSettings,
} from "../../../../lib/util/monetizationRouteUtils";

export async function GET() {
  const payload = await cacheJson("fire:options:public", 120, async () => {
    const settings = await getMonetizationSettings().catch(() => null);
    return {
      supportPresets: settings?.supportPresets?.length
        ? settings.supportPresets
        : defaultSupportPresets,
      minAmount: 1,
      maxAmount: 500,
    };
  });
  return NextResponse.json(payload);
}
