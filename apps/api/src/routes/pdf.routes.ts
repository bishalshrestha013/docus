
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { PDF_JOB_NAME } from "@docus/shared";

const createPdfSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(50000),
});

const jobParamsSchema = z.object({
  jobId: z.string().min(1).max(200),
});

export const pdfRoutes: FastifyPluginAsync = async (app) => {
  app.post("/pdfs", async (request, reply) => {
    const parsed = createPdfSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid request body",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    if (app.redis.status !== "ready") {
      return reply.code(503).send({
        message: "PDF queue is temporarily unavailable",
      });
    }

    try {
      const job = await app.pdfQueue.add(
        PDF_JOB_NAME,
        parsed.data
      );

      const statusUrl = `/api/pdfs/${job.id}`;

      return reply
        .code(202)
        .header("Location", statusUrl)
        .send({
          message: "PDF generation job accepted",
          jobId: job.id,
          statusUrl,
        });
    } catch (error) {
      request.log.error(
        { err: error },
        "Failed to enqueue PDF job"
      );

      return reply.code(503).send({
        message: "Unable to confirm PDF job submission",
      });
    }
  });

  app.get("/pdfs/:jobId", async (request, reply) => {
    const parsed = jobParamsSchema.safeParse(request.params);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid job ID",
      });
    }

    try {
      const job = await app.pdfQueue.getJob(
        parsed.data.jobId
      );

      if (!job) {
        return reply.code(404).send({
          message: "Job not found",
        });
      }

      const state = await job.getState();

      return {
        jobId: job.id,
        name: job.name,
        status: state,
        progress: job.progress,
        attemptsMade: job.attemptsMade,
        result:
          state === "completed" ? job.returnvalue : null,
        createdAt: new Date(job.timestamp).toISOString(),
        startedAt: job.processedOn
          ? new Date(job.processedOn).toISOString()
          : null,
        finishedAt: job.finishedOn
          ? new Date(job.finishedOn).toISOString()
          : null,
      };
    } catch (error) {
      request.log.error(
        { err: error },
        "Failed to retrieve PDF job"
      );

      return reply.code(503).send({
        message: "Unable to retrieve job status",
      });
    }
  });
};
