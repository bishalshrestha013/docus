import type { PdfQueue } from "../queues/pdf.queue.js";

export async function getPdfStatus(queue: PdfQueue, jobId: string) {
  const state = await queue.getJobState(jobId);

  const job = await queue.getJob(jobId);

  if (!job) {
    return null;
  }

  return {
    jobId: job.id ?? jobId,

    name: job.name,

    status: state,

    progress: job.progress,

    attemptsMade: job.attemptsMade,

    maxAttempts: job.opts.attempts ?? 1,

    result: state === "completed" ? job.returnvalue : null,

    error: state === "failed" ? "PDF generation failed" : null,

    createdAt: new Date(job.timestamp).toISOString(),

    startedAt: job.processedOn ? new Date(job.processedOn).toISOString() : null,

    finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
  };
}
