import { getMongoDb } from "../db/mongodb";
import { updateProviderChatRuntime } from "./providerChatRuntimeStore";

export async function setProviderChatRuntime(
  uid: string,
  provider: "twitch" | "kick",
  runtime: Record<string, unknown>,
) {
  await updateProviderChatRuntime(uid, provider, runtime);
}

export async function markProviderRuntimeError(
  uid: string,
  provider: "twitch" | "kick",
  message: string,
) {
  const safeMessage = message.slice(0, 240);
  await setProviderChatRuntime(uid, provider, {
    status: "error",
    lastError: safeMessage,
  });
  await getMongoDb()
    .then((db) =>
      db
        .collection("platform_connections")
        .updateOne(
          { uid, provider },
          { $set: { lastError: safeMessage, updatedAt: new Date() } },
        ),
    )
    .catch(() => null);
}

export async function markProviderRuntimeConnected(
  uid: string,
  provider: "twitch" | "kick",
) {
  await setProviderChatRuntime(uid, provider, {
    status: "connected",
    lastError: "",
  });
  await getMongoDb()
    .then((db) =>
      db.collection("platform_connections").updateOne(
        { uid, provider },
        {
          $unset: { lastError: "", "chatRuntime.lastError": "" },
          $set: { updatedAt: new Date() },
        },
      ),
    )
    .catch(() => null);
}
