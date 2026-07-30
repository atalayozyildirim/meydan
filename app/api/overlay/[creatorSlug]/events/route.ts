import { NextResponse } from "next/server";
import { hasMongoConfig } from "../../../../../lib/db/mongodb";
import { getOverlayEvents } from "../../../../../src/modules/overlay/overlay.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ creatorSlug: string }> },
) {
  if (!hasMongoConfig()) return NextResponse.json({ events: [] });
  const { creatorSlug } = await context.params;
  return NextResponse.json({
    events: await getOverlayEvents(creatorSlug).catch(() => []),
  });
}
