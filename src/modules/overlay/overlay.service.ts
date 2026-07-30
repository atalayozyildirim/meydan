import { getMongoDb } from "../../../lib/db/mongodb";
import { streamEvents } from "../analytics/analytics.repository";
import type { OverlayEvent } from "./overlay.types";

export async function getOverlayEvents(creatorSlug: string): Promise<OverlayEvent[]> {
  const db = await getMongoDb();
  const profile = await db.collection("profiles").findOne(
    {
      $or: [
        { username: creatorSlug },
        { uid: creatorSlug },
        { "creatorLinks.kickUsername": creatorSlug },
      ],
    },
    { projection: { uid: 1 } },
  );
  const creatorId = typeof profile?.uid === "string" ? profile.uid : creatorSlug;
  const rows = await streamEvents(db)
    .find({ creatorId, type: { $in: ["kick", "gift_sub", "new_subscriber", "support"] } })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();
  return rows.map((event) => ({
    id: `${event.type}:${event.createdAt.getTime()}:${event.username ?? ""}`,
    type: event.type,
    text: overlayText(event),
    createdAt: event.createdAt.toISOString(),
  }));
}

function overlayText(event: {
  type: string;
  username?: string;
  amount?: number;
  giftCount?: number;
}) {
  const name = event.username || "Bir izleyici";
  if (event.type === "gift_sub") return `${name} ${event.giftCount ?? 1} gift sub gönderdi`;
  if (event.type === "new_subscriber") return `${name} yeni abone oldu`;
  if (event.type === "support") return `${name} 🔥 x${event.amount ?? 1} bıraktı`;
  return `${name} kick gönderdi`;
}
