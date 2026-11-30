
import { Queue } from "bullmq";
import type { Redis } from "ioredis";

import type {
  PdfJobData,
  PdfJobResult,
  PdfJobName,
} from "../types/pdf.types.js";

export const PDF_QUEUE_NAME = "pdf-generation";

export type PdfQueue = Queue<
  PdfJobData,
  PdfJobResult,
  PdfJobName
>;

export function createPdfQueue(connection: Redis): PdfQueue {
  return new Queue<PdfJobData, PdfJobResult, PdfJobName>(
    PDF_QUEUE_NAME,
    {
      connection,

      prefix: "docus",

      defaultJobOptions: {
        attempts: 3,

        backoff: {
          type: "exponential",
          delay: 5000,
        },

        removeOnComplete: {
          age: 86400,
          count: 1000,
        },

        removeOnFail: {
          age: 604800,
          count: 5000,
        },
      },
    }
  );
}
