
import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";
import type { Redis } from "ioredis";
import { createRedisClient } from "../lib/redis.js";

declare module "fastify" {
  interface FastifyInstance {
    redis: Redis;
  }
}

const redisPlugin: FastifyPluginAsync = async (app) => {
  const redis = createRedisClient();

  redis.on("connect", () => {
    app.log.info("Redis connection established");
  });

  redis.on("ready", () => {
    app.log.info("Redis is ready");
  });

  redis.on("error", (error) => {
    app.log.error({ err: error }, "Redis connection error");
  });

  redis.on("close", () => {
    app.log.warn("Redis connection closed");
  });

  redis.on("reconnecting", (delay: number) => {
    app.log.warn({ delay }, "Redis reconnecting");
  });

  redis.on("end", () => {
    app.log.info("Redis connection ended");
  });

  try {
    await redis.connect();
    await redis.ping();
  } catch (error) {
    redis.disconnect();
    throw error;
  }

  app.decorate("redis", redis);

  app.addHook("onClose", async () => {
    try {
      if (redis.status === "ready") {
        await redis.quit();
      }
    } finally {
      redis.disconnect();
    }

    app.log.info("Redis client disconnected");
  });
};

export default fp(redisPlugin, {
  name: "redis-plugin",
});
