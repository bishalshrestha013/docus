
import { setTimeout as sleep } from "node:timers/promises";

import {
  type Job,
  UnrecoverableError,
} from "bullmq";

import {
  PDF_JOB_NAME,
  type PdfJobData,
  type PdfJobResult,
  type PdfJobName,
} from "@docus/shared";

export async function processPdf(
  job: Job<PdfJobData, PdfJobResult, PdfJobName>
): Promise<PdfJobResult> {
  if (job.name !== PDF_JOB_NAME) {
    throw new UnrecoverableError(
      `Unsupported job name: ${job.name}`
    );
  }

  await job.log("Starting PDF generation");

  console.log(`[Job ${job.id}] Processing started`);

  await job.updateProgress(0);

  for (const progress of [20, 40, 60, 80, 100]) {
    await sleep(1000);

    await job.updateProgress(progress);

    console.log(`[Job ${job.id}] Progress: ${progress}%`);
  }

  await job.log("PDF generation simulation completed");

  return {
    simulated: true,
    message: "PDF generation simulated successfully",
  };
}
