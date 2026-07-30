import { MongoClient, type Db } from "mongodb";

const uri =
  process.env.MONGODB_URI ??
  process.env.MONGODB_URL ??
  process.env.MONGO_URI ??
  process.env.MONGO_URL;

function getDbName() {
  if (process.env.MONGODB_DB) return process.env.MONGODB_DB;
  if (!uri) return "meydan";

  try {
    const pathname = new URL(uri).pathname.replace("/", "");
    return pathname || "meydan";
  } catch {
    return "meydan";
  }
}

const dbName = getDbName();

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;
let pendingClient: Promise<MongoClient> | null = null;
let indexesReady = false;

export function hasMongoConfig() {
  return Boolean(uri);
}

export async function getMongoDb() {
  if (!uri) {
    throw new Error("MONGODB_URI or MONGODB_URL is required for the feed database.");
  }

  if (cachedClient && cachedDb) return cachedDb;

  if (!pendingClient) {
    const client = new MongoClient(uri, {
      // Atlas/TLS sorunlarında request'i 30 sn kilitlemek yerine hızlı düşüp
      // üst katmanın cache/fallback cevabı vermesine izin veriyoruz.
      serverSelectionTimeoutMS: Number(
        process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS ?? 5000,
      ),
      connectTimeoutMS: Number(process.env.MONGODB_CONNECT_TIMEOUT_MS ?? 5000),
      socketTimeoutMS: Number(process.env.MONGODB_SOCKET_TIMEOUT_MS ?? 15000),
      maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE ?? 12),
      minPoolSize: 0,
      retryReads: true,
      retryWrites: true,
    });
    pendingClient = client.connect().then(() => client);
  }

  let client: MongoClient;
  try {
    client = await pendingClient;
  } catch (error) {
    pendingClient = null;
    throw error;
  }

  cachedClient = client;
  cachedDb = client.db(dbName);
  if (!indexesReady) {
    indexesReady = true;
    void Promise.all([
      cachedDb.collection("feed_posts").createIndex({ createdAt: -1 }),
      cachedDb.collection("feed_posts").createIndex({ createdAt: -1, _id: -1 }),
      cachedDb.collection("feed_posts").createIndex({ authorId: 1, createdAt: -1, _id: -1 }),
      cachedDb.collection("feed_posts").createIndex({ communityId: 1, createdAt: -1, _id: -1 }),
      cachedDb.collection("feed_posts").createIndex({ communityId: 1, authorId: 1, createdAt: -1 }),
      cachedDb.collection("feed_posts").createIndex({ "quote.postId": 1, createdAt: -1 }),
      cachedDb.collection("feed_posts").createIndex({ "poll.options.id": 1 }),
      cachedDb.collection("user_follows").createIndex({ followerId: 1, createdAt: -1 }),
      cachedDb
        .collection("user_follows")
        .createIndex({ followingId: 1, createdAt: -1 }),
      cachedDb
        .collection("user_follows")
        .createIndex({ followerId: 1, followingId: 1 }, { unique: true }),
      cachedDb.collection("profiles").createIndex({ uid: 1 }, { unique: true }),
      cachedDb
        .collection("profiles")
        .createIndex({ walletId: 1 }, { unique: true, sparse: true }),
      cachedDb.collection("profiles").createIndex({ username: 1 }),
      cachedDb.collection("profiles").createIndex({ displayName: 1 }),
      cachedDb.collection("profiles").createIndex({ "creatorModerators.uid": 1 }),
      cachedDb
        .collection("profiles")
        .createIndex({ "studioModeratorFor.creatorId": 1 }),
      cachedDb.collection("reports").createIndex({ createdAt: -1 }),
      cachedDb.collection("reports").createIndex({ reportedUserId: 1 }),
      cachedDb.collection("badges").createIndex({ id: 1 }, { unique: true }),
      cachedDb.collection("badges").createIndex({ createdAt: -1 }),
      cachedDb.collection("communities").createIndex({ id: 1 }, { unique: true }),
      cachedDb.collection("communities").createIndex({ creatorId: 1, createdAt: -1 }),
      cachedDb
        .collection("communities")
        .createIndex({ memberCount: -1, createdAt: -1 }),
      cachedDb
        .collection("community_members")
        .createIndex({ communityId: 1, uid: 1 }, { unique: true }),
      cachedDb.collection("community_members").createIndex({ uid: 1, joinedAt: -1 }),
      cachedDb
        .collection("monetization_settings")
        .createIndex({ key: 1 }, { unique: true }),
      cachedDb.collection("store_orders").createIndex({ uid: 1, createdAt: -1 }),
      cachedDb.collection("store_orders").createIndex({ gatewaySessionId: 1 }),
      cachedDb.collection("badge_orders").createIndex({ uid: 1, createdAt: -1 }),
      cachedDb.collection("badge_orders").createIndex({ stripeSessionId: 1 }),
      cachedDb.collection("profiles").createIndex({ stripeConnectAccountId: 1 }),
      cachedDb.collection("platform_logs").createIndex({ createdAt: -1 }),
      cachedDb.collection("platform_logs").createIndex({ actorId: 1, createdAt: -1 }),
      cachedDb.collection("platform_logs").createIndex({ action: 1, createdAt: -1 }),
      cachedDb
        .collection("identity_verification_requests")
        .createIndex({ status: 1, createdAt: -1 }),
      cachedDb
        .collection("identity_verification_requests")
        .createIndex({ uid: 1, status: 1 }),
      cachedDb.collection("verification_attempts").createIndex({ createdAt: -1 }),
      cachedDb
        .collection("verification_attempts")
        .createIndex({ uid: 1, createdAt: -1 }),
      cachedDb.collection("notifications").createIndex({ userId: 1, createdAt: -1 }),
      cachedDb
        .collection("notifications")
        .createIndex({ userId: 1, readAt: 1, createdAt: -1 }),
      cachedDb
        .collection("fire_transactions")
        .createIndex({ senderId: 1, createdAt: -1 }),
      cachedDb
        .collection("fire_transactions")
        .createIndex({ receiverId: 1, createdAt: -1 }),
      cachedDb
        .collection("fire_transactions")
        .createIndex({ postId: 1, createdAt: -1 }),
      cachedDb.collection("fire_transactions").createIndex({ type: 1, createdAt: -1 }),
      cachedDb
        .collection("support_events")
        .createIndex({ postAuthorId: 1, createdAt: -1 }),
      cachedDb
        .collection("kick_chat_events")
        .createIndex({ creatorId: 1, createdAt: -1 }),
      cachedDb
        .collection("kick_chat_events")
        .createIndex({ creatorId: 1, platform: 1, createdAt: -1 }),
      cachedDb
        .collection("platform_stream_snapshots")
        .createIndex({ creatorId: 1, platform: 1, capturedAt: -1 }),
      cachedDb
        .collection("platform_stream_snapshots")
        .createIndex({ creatorId: 1, platform: 1, day: 1 }),
      cachedDb.collection("stream_snapshots").createIndex({ creatorId: 1, collectedAt: -1 }),
      cachedDb.collection("stream_snapshots").createIndex({ creatorId: 1, platform: 1, collectedAt: -1 }),
      cachedDb.collection("stream_snapshots").createIndex({ platform: 1 }),
      cachedDb.collection("stream_events").createIndex({ creatorId: 1, createdAt: -1 }),
      cachedDb.collection("stream_events").createIndex({ creatorId: 1, platform: 1, createdAt: -1 }),
      cachedDb.collection("stream_events").createIndex({ platform: 1 }),
      cachedDb.collection("stream_events").createIndex({ type: 1 }),
      cachedDb
        .collection("stream_events")
        .createIndex(
          { creatorId: 1, platform: 1, "metadata.externalEventId": 1 },
          { unique: true, sparse: true },
        ),
      cachedDb.collection("chat_metrics").createIndex({ creatorId: 1, createdAt: -1 }),
      cachedDb.collection("chat_metrics").createIndex({ creatorId: 1, platform: 1, windowEnd: -1 }),
      cachedDb.collection("chat_metrics").createIndex({ platform: 1 }),
      cachedDb.collection("ai_analyses").createIndex({ creatorId: 1, createdAt: -1 }),
      cachedDb.collection("ai_analyses").createIndex({ creatorId: 1, platform: 1, createdAt: -1 }),
      cachedDb.collection("ai_analyses").createIndex({ platform: 1 }),
      cachedDb
        .collection("studio_giveaways")
        .createIndex({ creatorId: 1, platform: 1, status: 1, createdAt: -1 }),
      cachedDb.collection("studio_quizzes").createIndex({ id: 1 }, { unique: true }),
      cachedDb.collection("studio_quizzes").createIndex({ key: 1, updatedAt: -1 }),
      cachedDb
        .collection("studio_quizzes")
        .createIndex({ creatorId: 1, platform: 1, updatedAt: -1 }),
      cachedDb
        .collection("studio_quizzes")
        .createIndex({ deleteAfter: 1 }, { expireAfterSeconds: 0 }),
      cachedDb
        .collection("platform_connections")
        .createIndex({ uid: 1, provider: 1 }, { unique: true }),
      cachedDb
        .collection("platform_connections")
        .createIndex({ provider: 1, providerUserId: 1, status: 1 }),
      cachedDb
        .collection("platform_oauth_states")
        .createIndex({ state: 1, provider: 1 }),
      cachedDb
        .collection("platform_oauth_states")
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      cachedDb
        .collection("pending_platform_connections")
        .createIndex({ tempKey: 1 }, { unique: true }),
      cachedDb
        .collection("pending_platform_connections")
        .createIndex({ deleteAfter: 1 }, { expireAfterSeconds: 0 }),
      cachedDb
        .collection("platform_chat_runtimes")
        .createIndex({ uid: 1, provider: 1 }, { unique: true }),
      cachedDb
        .collection("platform_chat_runtimes")
        .createIndex({ provider: 1, status: 1, updatedAt: -1 }),
      cachedDb.collection("security_events").createIndex({ createdAt: -1 }),
    ]).catch(() => {
      indexesReady = false;
    });
  }
  return cachedDb;
}

export async function getMongoClient() {
  await getMongoDb();
  if (!cachedClient) {
    throw new Error("MongoDB client could not be initialized.");
  }
  return cachedClient;
}
