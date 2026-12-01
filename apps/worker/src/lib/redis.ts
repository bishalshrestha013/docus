
import type { ConnectionOptions } from "bullmq";

import { env } from "../config/env.js";

export function createWorkerRedisOptions(): ConnectionOptions {
  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD,
    db: env.REDIS_DB,

    maxRetriesPerRequest: null,

    enableReadyCheck: true,
    enableOfflineQueue: true,

    connectTimeout: 5000,

    retryStrategy(times: number) {
      return Math.min(times * 200, 3000);
    },
  };
}
