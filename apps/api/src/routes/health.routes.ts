
import type { FastifyPluginAsync } from "fastify";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/health", async () => {
    return {
      status: "ok",
      service: "docus-api",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  });

  app.get("/ready", async (_request, reply) => {
    try {
      const start = performance.now();

      await app.redis.ping();

      const latency = performance.now() - start;

      return {
        status: "ready",
        checks: {
          redis: {
            status: "up",
            latencyMs: Number(latency.toFixed(2)),
          },
        },
      };
    } catch (error) {
      app.log.warn({ err: error }, "Readiness check failed");

      return reply.code(503).send({
        status: "not_ready",
        checks: {
          redis: {
            status: "down",
          },
        },
      });
    }
  });
};
