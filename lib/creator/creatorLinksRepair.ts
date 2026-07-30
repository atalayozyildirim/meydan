import { getMongoDb } from "../db/mongodb";

type CreatorLinks = {
  channelName?: string;
  primaryPlatform?: string;
  kickUsername?: string;
  twitchUsername?: string;
  youtubeUrl?: string;
  liveUrl?: string;
  note?: string;
};

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function normalizePrimaryPlatform(value: unknown, links: CreatorLinks) {
  const raw = cleanText(value, 24).toLowerCase();
  if (raw === "kick" || raw === "twitch") return raw;
  if (links.kickUsername) return "kick";
  if (links.twitchUsername) return "twitch";
  return "";
}

export async function resolveCreatorLinksFromConnections(
  uid: string,
  current?: CreatorLinks | null,
) {
  const links: CreatorLinks = { ...(current ?? {}) };
  const normalizedPrimary = normalizePrimaryPlatform(links.primaryPlatform, links);
  if (normalizedPrimary) links.primaryPlatform = normalizedPrimary;
  else delete links.primaryPlatform;
  const needsKick = !links.kickUsername;
  const needsTwitch = !links.twitchUsername;
  const needsPrimary = !links.primaryPlatform;
  if (!needsKick && !needsTwitch && !needsPrimary) return links;

  const db = await getMongoDb();
  const connections = await db
    .collection("platform_connections")
    .find(
      { uid, status: "connected" },
      { projection: { provider: 1, login: 1, displayName: 1, updatedAt: 1 } },
    )
    .sort({ updatedAt: -1 })
    .limit(5)
    .maxTimeMS(1500)
    .toArray();

  for (const connection of connections) {
    const provider = cleanText(connection.provider, 20);
    const login = cleanText(connection.login, 80).replace(/^@+/, "");
    if (!login) continue;
    if (provider === "kick" && !links.kickUsername) links.kickUsername = login;
    if (provider === "twitch" && !links.twitchUsername) links.twitchUsername = login;
    if (!links.primaryPlatform && (provider === "kick" || provider === "twitch")) {
      links.primaryPlatform = provider;
    }
    if (!links.channelName)
      links.channelName = cleanText(connection.displayName, 120) || login;
  }

  return links;
}

export async function repairProfileCreatorLinks(
  uid: string,
  current?: CreatorLinks | null,
) {
  const nextLinks = await resolveCreatorLinksFromConnections(uid, current);
  const hasUsefulLink = Boolean(nextLinks.kickUsername || nextLinks.twitchUsername);
  if (!hasUsefulLink) return nextLinks;

  const currentKey = JSON.stringify(current ?? {});
  const nextKey = JSON.stringify(nextLinks);
  if (currentKey !== nextKey) {
    const db = await getMongoDb();
    await db.collection("profiles").updateOne(
      { uid },
      {
        $set: {
          creatorLinks: nextLinks,
          updatedAt: new Date(),
        },
      },
    );
  }
  return nextLinks;
}
