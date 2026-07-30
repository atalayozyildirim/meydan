import { getMongoDb } from "../db/mongodb";
import type { StreamProvider } from "../platformApis/platformConnections";

export type ProviderChatRuntimeStatus =
  | "resolving"
  | "connecting"
  | "subscribed"
  | "connected"
  | "reconnecting"
  | "error";

export type ProviderChatRuntime = {
  uid?: string;
  provider?: StreamProvider;
  login?: string;
  status?: ProviderChatRuntimeStatus;
  chatroomId?: string;
  kickChannelId?: string;
  channelCandidates?: string[];
  lastSubscribedChannel?: string;
  lastEvent?: string;
  lastEventAt?: Date;
  lastMessageAt?: Date;
  lastError?: string;
  updatedAt?: Date;
  createdAt?: Date;
};

export async function getProviderChatRuntime(uid: string, provider: StreamProvider) {
  const db = await getMongoDb();
  return db
    .collection<ProviderChatRuntime>("platform_chat_runtimes")
    .findOne({ uid, provider });
}

export async function updateProviderChatRuntime(
  uid: string,
  provider: StreamProvider,
  runtime: Record<string, unknown>,
) {
  const db = await getMongoDb();
  const now = new Date();
  const runtimeWithDate = {
    ...runtime,
    uid,
    provider,
    updatedAt: now,
  };
  await Promise.all([
    db.collection("platform_chat_runtimes").updateOne(
      { uid, provider },
      {
        $set: runtimeWithDate,
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    ),
    db.collection("platform_connections").updateOne(
      { uid, provider },
      {
        $set: {
          ...Object.fromEntries(
            Object.entries(runtime).map(([key, value]) => [
              `chatRuntime.${key}`,
              value,
            ]),
          ),
          "chatRuntime.updatedAt": now,
          updatedAt: now,
        },
      },
    ),
  ]).catch(() => null);
}
