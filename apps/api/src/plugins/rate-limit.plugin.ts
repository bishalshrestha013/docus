import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";

import rateLimit from "@fastify/rate-limit";

import { QUEUE_PREFIX } from "@docus/shared";

import { env } from "../config/env.js";

const rateLimitPlugin: FastifyPluginAsync = async (app) => {
  await app.register(rateLimit, {
    global: false,

    redis: app.redis,

    nameSpace: `${QUEUE_PREFIX}:rate-limit:`,

    max: 100,

    timeWindow: env.RATE_LIMIT_WINDOW_MS,

    hook: "onRequest",

    skipOnError: false,

    continueExceeding: false,
  });

  app.log.info("Rate limiting initialized");
};

export default fp(rateLimitPlugin, {
  name: "rate-limit-plugin",

  dependencies: ["redis-plugin"],
});
