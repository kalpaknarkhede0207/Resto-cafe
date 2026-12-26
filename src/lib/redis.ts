import Redis from "ioredis";

export function isRedisEnabled(): boolean {
  return Boolean(process.env.REDIS_URL && process.env.REDIS_URL.trim().length > 0);
}

const globalForRedis = globalThis as unknown as {
  rosRedisClient?: Redis;
  rosRedisSubscriber?: Redis;
};

function createClient(): Redis {
  const url = process.env.REDIS_URL!.trim();
  const client = new Redis(url, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: false,
    lazyConnect: true,
    retryStrategy(times) {
      return Math.min(times * 250, 3000);
    },
  });
  client.on("error", (err) => {
    console.warn("[redis] connection warning:", err?.message || err);
  });
  return client;
}

export function getRedisClient(): Redis | null {
  if (!isRedisEnabled()) return null;
  if (!globalForRedis.rosRedisClient) {
    globalForRedis.rosRedisClient = createClient();
  }
  return globalForRedis.rosRedisClient;
}

export function getRedisSubscriber(): Redis | null {
  if (!isRedisEnabled()) return null;
  if (!globalForRedis.rosRedisSubscriber) {
    globalForRedis.rosRedisSubscriber = createClient();
  }
  return globalForRedis.rosRedisSubscriber;
}
