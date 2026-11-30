
import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";

import {
  createPdfQueue,
  type PdfQueue,
} from "../queues/pdf.queue.js";

declare module "fastify" {
  interface FastifyInstance {
    pdfQueue: PdfQueue;
  }
}

const queuePlugin: FastifyPluginAsync = async (app) => {
  const pdfQueue = createPdfQueue(app.redis);

  pdfQueue.on("error", (error) => {
    app.log.error({ err: error }, "PDF queue error");
  });

  try {
    await pdfQueue.waitUntilReady();
  } catch (error) {
    await pdfQueue.close();
    throw error;
  }

  app.decorate("pdfQueue", pdfQueue);

  app.addHook("onClose", async () => {
    await pdfQueue.close();

    app.log.info("PDF queue closed");
  });

  app.log.info("PDF queue initialized");
};

export default fp(queuePlugin, {
  name: "queue-plugin",
  dependencies: ["redis-plugin"],
});
