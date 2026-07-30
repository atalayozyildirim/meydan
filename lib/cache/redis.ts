import { createClient, type RedisClientType } from "redis";

const redisUrl = process.env.REDIS_URL;

let client: RedisClientType | null = null;
let pendingClient: Promise<RedisClientType | null> | null = null;
let disabled = false;

export function hasRedisConfig() {
  return Boolean(redisUrl) && !disabled;
}

async function getRedisClient() {
  if (!redisUrl || disabled) return null;
  if (client?.isOpen) return client;

  if (!pendingClient) {
    const nextClient = createClient({ url: redisUrl });
    nextClient.on("error", () => {
      disabled = true;
      pendingClient = null;
    });
    pendingClient = nextClient
      .connect()
      .then(() => {
        client = nextClient as RedisClientType;
        return client;
      })
      .catch(() => {
        disabled = true;
        return null;
      });
  }

  return pendingClient;
}

export async function getCacheJson<T>(key: string): Promise<T | null> {
  const redis = await getRedisClient();
  if (!redis) return null;

  try {
    const cached = await redis.get(key);
    return cached ? (JSON.parse(cached) as T) : null;
  } catch {
    return null;
  }
}

export async function setCacheJson<T>(key: string, value: T, ttlSeconds: number) {
  const redis = await getRedisClient();
  if (!redis) return;

  try {
    await redis.set(key, JSON.stringify(value), { EX: ttlSeconds });
  } catch {
    // Cache failures should never block the API response path.
  }
}

export async function cacheJson<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
) {
  const cached = await getCacheJson<T>(key);
  if (cached !== null) return cached;

  const value = await loader();
  await setCacheJson(key, value, ttlSeconds);
  return value;
}

export async function deleteCacheKeys(keys: string[]) {
  const redis = await getRedisClient();
  const uniqueKeys = Array.from(new Set(keys.filter(Boolean)));
  if (!redis || uniqueKeys.length === 0) return;

  try {
    await redis.del(uniqueKeys);
  } catch {
    // Best-effort invalidation.
  }
}

export async function deleteCacheByPrefix(prefix: string) {
  const redis = await getRedisClient();
  if (!redis || !prefix) return;

  const keys: string[] = [];
  try {
    for await (const key of redis.scanIterator({
      MATCH: `${prefix}*`,
      COUNT: 100,
    })) {
      keys.push(String(key));
      if (keys.length >= 100) {
        await redis.del(keys.splice(0));
      }
    }
    if (keys.length) await redis.del(keys);
  } catch {
    // Best-effort invalidation.
  }
}
