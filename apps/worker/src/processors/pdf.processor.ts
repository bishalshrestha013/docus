import { type Job, UnrecoverableError } from "bullmq";
import { setTimeout as sleep } from "node:timers/promises";

import { z } from "zod";

import {
  PDF_JOB_NAME,
  type PdfJobData,
  type PdfJobResult,
  type PdfJobName,
} from "@docus/shared";

import { generatePdf } from "../services/pdf.service.js";
import { savePdfLocally } from "../storage/local.storage.js";

const pdfJobSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(50000),
});

export async function processPdf(
  job: Job<PdfJobData, PdfJobResult, PdfJobName>,
): Promise<PdfJobResult> {
  if (job.name !== PDF_JOB_NAME) {
    throw new UnrecoverableError(`Unsupported job name: ${job.name}`);
  }

  if (!job.id) {
    throw new UnrecoverableError("Missing job ID");
  }

  const parsed = pdfJobSchema.safeParse(job.data);

  if (!parsed.success) {
    throw new UnrecoverableError("Invalid PDF job payload");
  }

  await job.updateProgress(0);

  await job.log("Starting PDF generation");

  console.log(`[Job ${job.id}] Generating PDF`);

  await job.updateProgress(10);

  const pdfBuffer = await generatePdf(parsed.data);

  // [TODO: remove this in the production, this is for simulation, sleep for 15sec so that it takes 15sec time to generate pdf]
  await sleep(15000);

  await job.updateProgress(70);

  await job.log(`PDF generated: ${pdfBuffer.length} bytes`);

  const result = await savePdfLocally(job.id, pdfBuffer);

  await job.updateProgress(100);

  await job.log("PDF saved successfully");

  console.log(`[Job ${job.id}] PDF saved: ${result.fileName}`);

  return result;
}
