
import Fastify from "fastify";
import { env } from "./config/env.js";
import { healthRoutes } from "./routes/health.routes.js";
import redisPlugin from "./plugins/redis.plugin.js";

export function buildApp() {
  const app = Fastify({
    logger: {
      level: "info",
      transport:
        env.NODE_ENV === "development"
          ? {
              target: "pino-pretty",
              options: {
                colorize: true,
                translateTime: "SYS:standard",
                ignore: "pid,hostname",
              },
            }
          : undefined,
    },
  });

  app.register(redisPlugin);
  app.register(healthRoutes);

  return app;
}
