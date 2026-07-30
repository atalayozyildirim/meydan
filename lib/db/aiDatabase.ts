import { MongoClient, type Db } from "mongodb";
import { getMongoClient, hasMongoConfig } from "./mongodb";

const aiUri =
  process.env.AI_MONGODB_URI ??
  process.env.AI_MONGODB_URL ??
  process.env.ANALYTICS_MONGODB_URI ??
  process.env.ANALYTICS_MONGODB_URL;

function getAiDbName() {
  if (process.env.AI_MONGODB_DB) return process.env.AI_MONGODB_DB;
  if (process.env.ANALYTICS_MONGODB_DB) return process.env.ANALYTICS_MONGODB_DB;
  if (!aiUri) return process.env.MONGODB_AI_DB || "meydan_ai";

  try {
    const pathname = new URL(aiUri).pathname.replace("/", "");
    return pathname || "meydan_ai";
  } catch {
    return "meydan_ai";
  }
}

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;
let pendingClient: Promise<MongoClient> | null = null;
let indexesReady = false;

export function hasAiDatabaseConfig() {
  return Boolean(aiUri) || hasMongoConfig();
}

export async function getAiDatabase() {
  if (!aiUri) {
    const client = await getMongoClient();
    const db = client.db(getAiDbName());
    if (!indexesReady) {
      indexesReady = true;
      void ensureAiIndexes(db).catch(() => {
        indexesReady = false;
      });
    }
    return db;
  }

  if (cachedClient && cachedDb) return cachedDb;
  if (!pendingClient) {
    const client = new MongoClient(aiUri, {
      serverSelectionTimeoutMS: Number(
        process.env.AI_MONGODB_SERVER_SELECTION_TIMEOUT_MS ?? 5000,
      ),
      connectTimeoutMS: Number(process.env.AI_MONGODB_CONNECT_TIMEOUT_MS ?? 5000),
      socketTimeoutMS: Number(process.env.AI_MONGODB_SOCKET_TIMEOUT_MS ?? 15000),
      maxPoolSize: Number(process.env.AI_MONGODB_MAX_POOL_SIZE ?? 8),
      minPoolSize: 0,
      retryReads: true,
      retryWrites: true,
    });
    pendingClient = client.connect().then(() => client);
  }

  cachedClient = await pendingClient;
  cachedDb = cachedClient.db(getAiDbName());

  if (!indexesReady) {
    indexesReady = true;
    void ensureAiIndexes(cachedDb).catch(() => {
      indexesReady = false;
    });
  }

  return cachedDb;
}

function ensureAiIndexes(db: Db) {
  return Promise.all([
    db.collection("analytics_events").createIndex({ createdAt: -1 }),
    db.collection("analytics_events").createIndex({ actorId: 1, createdAt: -1 }),
    db.collection("analytics_events").createIndex({ event: 1, createdAt: -1 }),
    db.collection("platform_logs").createIndex({ createdAt: -1 }),
    db.collection("platform_logs").createIndex({ action: 1, createdAt: -1 }),
    db.collection("platform_logs").createIndex({ actorId: 1, createdAt: -1 }),
    db.collection("studio_ai_snapshots").createIndex({ creatorId: 1, createdAt: -1 }),
  ]);
}

export async function writeAnalyticsEvent(input: {
  event: string;
  actorId?: string;
  targetId?: string;
  source?: string;
  metadata?: Record<string, unknown>;
}) {
  if (!hasAiDatabaseConfig()) return;
  const db = await getAiDatabase();
  await db.collection("analytics_events").insertOne({
    event: input.event.slice(0, 120),
    actorId: input.actorId?.slice(0, 160),
    targetId: input.targetId?.slice(0, 160),
    source: input.source?.slice(0, 80) ?? "app",
    metadata: input.metadata ?? {},
    createdAt: new Date(),
  });
}
