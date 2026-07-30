import { fetchKickLiveSnapshot } from "../../../lib/platformApis/kick";
import {
  getConnectedProvider,
  getValidProviderAccessToken,
} from "../../../lib/platformApis/platformConnections";
import {
  calculateChatMetric,
  saveStreamEvent,
  saveStreamSnapshot,
} from "../analytics/analytics.service";
import { normalizeKickIngestEvent, normalizeKickSnapshot } from "./kick.normalizer";
import type { KickIngestEventInput } from "./kick.types";

export async function collectKickSnapshot(creatorId: string) {
  const connection = await getConnectedProvider(creatorId, "kick").catch(() => null);
  const token = connection
    ? await getValidProviderAccessToken(connection).catch(() => undefined)
    : undefined;
  const handle = connection?.login || "";
  const live = handle
    ? await fetchKickLiveSnapshot(handle, token, connection?.providerUserId)
    : null;
  const snapshot = normalizeKickSnapshot({ creatorId, live });
  await saveStreamSnapshot(snapshot);
  return snapshot;
}

export async function collectKickEvents(input: KickIngestEventInput) {
  const event = normalizeKickIngestEvent(input);
  await saveStreamEvent(event);
  if (event.type === "chat_message") {
    await calculateChatMetric(input.creatorId, "kick", input.createdAt);
  }
  return event;
}
