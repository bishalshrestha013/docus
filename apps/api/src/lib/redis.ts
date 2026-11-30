
import { Redis, type RedisOptions } from "ioredis";
import { env } from "../config/env.js";

export function createRedisClient(): Redis {
  const options: RedisOptions = {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD,
    db: env.REDIS_DB,

    lazyConnect: true,
    enableReadyCheck: true,
    enableOfflineQueue: false,

    connectTimeout: 5000,
    commandTimeout: 3000,
    maxRetriesPerRequest: 1,

    retryStrategy(times) {
      return Math.min(times * 200, 3000);
    },
  };

  return new Redis(options);
}
