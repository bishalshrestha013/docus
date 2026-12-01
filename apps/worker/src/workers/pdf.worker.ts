
import { Worker } from "bullmq";

import {
  PDF_QUEUE_NAME,
  QUEUE_PREFIX,
  type PdfJobData,
  type PdfJobResult,
  type PdfJobName,
} from "@docus/shared";

import { env } from "../config/env.js";
import { createWorkerRedisOptions } from "../lib/redis.js";
import { processPdf } from "../processors/pdf.processor.js";

export function createPdfWorker() {
  const worker = new Worker<
    PdfJobData,
    PdfJobResult,
    PdfJobName
  >(
    PDF_QUEUE_NAME,
    processPdf,
    {
      connection: createWorkerRedisOptions(),

      prefix: QUEUE_PREFIX,

      concurrency: env.WORKER_CONCURRENCY,

      autorun: false,
    }
  );

  worker.on("ready", () => {
    console.log("[Worker] Redis connection ready");
  });

  worker.on("active", (job) => {
    console.log(`[Worker] Job ${job.id} is active`);
  });

  worker.on("completed", (job, result) => {
    console.log(
      `[Worker] Job ${job.id} completed`,
      result
    );
  });

  worker.on("failed", (job, error) => {
    console.error(
      `[Worker] Job ${job?.id ?? "unknown"} failed an attempt`,
      error.message
    );
  });

  worker.on("stalled", (jobId) => {
    console.warn(`[Worker] Job ${jobId} stalled`);
  });

  worker.on("drained", () => {
    console.log("[Worker] No waiting jobs available");
  });

  worker.on("error", (error) => {
    console.error("[Worker] Error:", error);
  });

  return worker;
}
