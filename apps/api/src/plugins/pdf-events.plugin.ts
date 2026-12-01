import type { FastifyPluginAsync } from "fastify";
import { QueueEvents } from "bullmq";
import { z } from "zod";

import { PDF_QUEUE_NAME, QUEUE_PREFIX } from "@docus/shared";

import { env } from "../config/env.js";

import { getPdfStatus } from "../services/pdf-status.service.js";

const HEARTBEAT_INTERVAL = 15000;

const MAX_CONNECTIONS = 100;

const paramsSchema = z.object({
  jobId: z.string().min(1).max(200),
});

type Subscriber = () => void;

export const pdfEventsPlugin: FastifyPluginAsync = async (app) => {
  const queueEvents = new QueueEvents(PDF_QUEUE_NAME, {
    prefix: QUEUE_PREFIX,

    connection: {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD,
      db: env.REDIS_DB,

      maxRetriesPerRequest: null,
      enableOfflineQueue: true,

      connectTimeout: 5000,

      retryStrategy(times: number) {
        return Math.min(times * 200, 3000);
      },
    },

    autorun: false,
  });

  const subscribers = new Map<string, Set<Subscriber>>();

  const openStreams = new Set<() => void>();

  let closing = false;

  function notify({ jobId }: { jobId: string }) {
    const listeners = subscribers.get(jobId);

    if (!listeners) {
      return;
    }

    for (const listener of listeners) {
      listener();
    }
  }

  queueEvents.on("waiting", notify);
  queueEvents.on("active", notify);
  queueEvents.on("progress", notify);
  queueEvents.on("completed", notify);
  queueEvents.on("failed", notify);
  queueEvents.on("delayed", notify);
  queueEvents.on("stalled", notify);
  queueEvents.on("removed", notify);

  queueEvents.on("error", (error) => {
    app.log.error({ err: error }, "QueueEvents error");
  });

  void queueEvents.run().catch((error) => {
    app.log.error({ err: error }, "QueueEvents processing loop stopped");
  });

  app.get(
    "/pdfs/:jobId/events",
    {
      config: {
        rateLimit: {
          max: env.RATE_LIMIT_PDF_EVENTS,
          timeWindow: env.RATE_LIMIT_WINDOW_MS,
        },
      },
    },
    async (request, reply) => {
      const parsed = paramsSchema.safeParse(request.params);

      if (!parsed.success) {
        return reply.code(400).send({
          message: "Invalid job ID",
        });
      }

      const { jobId } = parsed.data;

      if (closing || openStreams.size >= MAX_CONNECTIONS) {
        return reply.code(503).send({
          message: "Event stream unavailable",
        });
      }

      try {
        const status = await getPdfStatus(app.pdfQueue, jobId);

        if (!status) {
          return reply.code(404).send({
            message: "Job not found",
          });
        }
      } catch (error) {
        request.log.error({ err: error }, "Unable to initialize event stream");

        return reply.code(503).send({
          message: "Unable to retrieve job",
        });
      }

      if (reply.raw.destroyed) {
        reply.hijack();
        return;
      }

      if (closing || openStreams.size >= MAX_CONNECTIONS) {
        return reply.code(503).send({
          message: "Event stream unavailable",
        });
      }

      reply.hijack();

      const raw = reply.raw;

      let closed = false;
      let refreshing = false;
      let dirty = false;

      let lastJson: string | undefined;

      let heartbeat: ReturnType<typeof setInterval> | undefined;

      function closeStream(force = false) {
        if (closed) {
          return;
        }

        closed = true;

        if (heartbeat) {
          clearInterval(heartbeat);
        }

        const listeners = subscribers.get(jobId);

        listeners?.delete(scheduleRefresh);

        if (listeners?.size === 0) {
          subscribers.delete(jobId);
        }

        openStreams.delete(closeStream);

        if (!raw.destroyed) {
          if (force) {
            raw.destroy();
          } else if (!raw.writableEnded) {
            raw.end();
          }
        }
      }

      function write(message: string): boolean {
        if (closed || raw.destroyed || raw.writableEnded) {
          closeStream();
          return false;
        }

        try {
          const writable = raw.write(message);

          if (!writable) {
            closeStream(true);
            return false;
          }

          return true;
        } catch {
          closeStream(true);
          return false;
        }
      }

      async function refresh() {
        if (refreshing || closed) {
          return;
        }

        refreshing = true;

        try {
          while (dirty && !closed) {
            dirty = false;

            try {
              const status = await getPdfStatus(app.pdfQueue, jobId);

              if (closed) {
                return;
              }

              if (!status) {
                write(
                  `event: missing\n` + `data: ${JSON.stringify({ jobId })}\n\n`,
                );

                closeStream();
                return;
              }

              const json = JSON.stringify(status);

              if (json !== lastJson) {
                lastJson = json;

                write(`event: status\n` + `data: ${json}\n\n`);
              }

              if (status.status === "completed" || status.status === "failed") {
                closeStream();
                return;
              }
            } catch (error) {
              if (closed) {
                return;
              }

              request.log.warn({ err: error, jobId }, "Status refresh failed");

              lastJson = undefined;

              write(
                `event: unavailable\n` +
                  `data: {"message":"Status temporarily unavailable"}\n\n`,
              );
            }
          }
        } finally {
          refreshing = false;
        }
      }

      function scheduleRefresh() {
        if (closed) {
          return;
        }

        dirty = true;

        void refresh().catch((error) => {
          request.log.error(
            { err: error, jobId },
            "Event stream refresh failed",
          );

          closeStream(true);
        });
      }

      raw.once("close", () => closeStream());

      raw.once("error", () => closeStream(true));

      raw.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });

      raw.flushHeaders();

      if (!subscribers.has(jobId)) {
        subscribers.set(jobId, new Set());
      }

      subscribers.get(jobId)!.add(scheduleRefresh);

      openStreams.add(closeStream);

      heartbeat = setInterval(() => {
        if (write(": heartbeat\n\n")) {
          scheduleRefresh();
        }
      }, HEARTBEAT_INTERVAL);

      if (write("retry: 3000\n\n")) {
        scheduleRefresh();
      }
    },
  );

  app.addHook("preClose", async () => {
    closing = true;

    for (const close of openStreams) {
      close();
    }
  });

  app.addHook("onClose", async () => {
    await queueEvents.close();

    app.log.info("QueueEvents closed");
  });
};
