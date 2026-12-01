import Fastify from "fastify";

import { env } from "./config/env.js";

import redisPlugin from "./plugins/redis.plugin.js";
import rateLimitPlugin from "./plugins/rate-limit.plugin.js";
import queuePlugin from "./plugins/queue.plugin.js";
import { r2Client } from "./lib/r2.js";
import { bullBoardPlugin } from "./plugins/bull-board.plugin.js";
import { pdfEventsPlugin } from "./plugins/pdf-events.plugin.js";

import { healthRoutes } from "./routes/health.routes.js";
import { pdfRoutes } from "./routes/pdf.routes.js";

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
  app.register(rateLimitPlugin);

  app.register(queuePlugin);

  app.register(healthRoutes);

  app.register(pdfRoutes, {
    prefix: "/api",
  });

  app.register(pdfEventsPlugin, {
    prefix: "/api",
  });

  if (env.BULL_BOARD_ENABLED) {
    app.register(bullBoardPlugin);
  }

  app.addHook("onClose", async () => {
    r2Client.destroy();

    app.log.info("R2 client destroyed");
  });

  return app;
}
