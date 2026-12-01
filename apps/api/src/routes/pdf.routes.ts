import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { PDF_JOB_NAME } from "@docus/shared";
import { getPdfStatus } from "../services/pdf-status.service.js";
import { generatePdfDownloadUrl } from "../services/pdf-download.service.js";
import { env } from "../config/env.js";

const createPdfSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(50000),
});

const jobParamsSchema = z.object({
  jobId: z.string().min(1).max(200),
});

const pdfFileResultSchema = z.object({
  bucket: z.string().min(1),
  key: z.string().min(1),
  contentType: z.literal("application/pdf"),
  size: z.number().int().positive(),
});

export const pdfRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    "/pdfs",
    {
      config: {
        rateLimit: {
          max: env.RATE_LIMIT_PDF_CREATE,
          timeWindow: env.RATE_LIMIT_WINDOW_MS,
        },
      },
    },
    async (request, reply) => {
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
        const job = await app.pdfQueue.add(PDF_JOB_NAME, parsed.data);

        const statusUrl = `/api/pdfs/${job.id}`;
        const eventsUrl = `${statusUrl}/events`;

        return reply.code(202).header("Location", statusUrl).send({
          message: "PDF generation job accepted",
          jobId: job.id,
          statusUrl,
          eventsUrl,
        });
      } catch (error) {
        request.log.error({ err: error }, "Failed to enqueue PDF job");

        return reply.code(503).send({
          message: "Unable to confirm PDF job submission",
        });
      }
    },
  );

  app.get(
    "/pdfs/:jobId",
    {
      config: {
        rateLimit: {
          max: env.RATE_LIMIT_PDF_STATUS,
          timeWindow: env.RATE_LIMIT_WINDOW_MS,
        },
      },
    },
    async (request, reply) => {
      const parsed = jobParamsSchema.safeParse(request.params);

      if (!parsed.success) {
        return reply.code(400).send({
          message: "Invalid job ID",
        });
      }

      try {
        const status = await getPdfStatus(app.pdfQueue, parsed.data.jobId);

        if (!status) {
          return reply.code(404).send({
            message: "Job not found",
          });
        }

        return status;
      } catch (error) {
        request.log.error({ err: error }, "Failed to retrieve PDF job");

        return reply.code(503).send({
          message: "Unable to retrieve job status",
        });
      }
    },
  );

  app.get(
    "/pdfs/:jobId/download",
    {
      config: {
        rateLimit: {
          max: env.RATE_LIMIT_PDF_DOWNLOAD,
          timeWindow: env.RATE_LIMIT_WINDOW_MS,
        },
      },
    },
    async (request, reply) => {
      reply.header("Cache-Control", "private, no-store");

      const parsed = jobParamsSchema.safeParse(request.params);

      if (!parsed.success) {
        return reply.code(400).send({
          message: "Invalid job ID",
        });
      }

      const { jobId } = parsed.data;

      if (!/^[a-zA-Z0-9_-]+$/.test(jobId)) {
        return reply.code(400).send({
          message: "Invalid job ID",
        });
      }

      try {
        const status = await getPdfStatus(app.pdfQueue, jobId);

        if (!status) {
          return reply.code(404).send({
            message: "Job not found",
          });
        }

        if (status.status !== "completed") {
          return reply.code(409).send({
            message: "PDF is not ready for download",
            status: status.status,
            progress: status.progress,
          });
        }

        const result = pdfFileResultSchema.safeParse(status.result);

        if (!result.success) {
          return reply.code(409).send({
            message: "This job has no downloadable R2 PDF",
          });
        }

        const file = result.data;

        const expectedKey = `pdfs/${jobId}/document.pdf`;

        if (file.bucket !== env.R2_BUCKET_NAME || file.key !== expectedKey) {
          request.log.error({ jobId }, "Unexpected PDF storage location");

          return reply.code(500).send({
            message: "Invalid PDF storage reference",
          });
        }

        const signed = await generatePdfDownloadUrl(file);

        return {
          jobId,
          fileName: `job-${jobId}.pdf`,
          contentType: file.contentType,
          size: file.size,
          ...signed,
        };
      } catch (error) {
        request.log.error(
          { err: error, jobId },
          "Failed to generate PDF download URL",
        );

        return reply.code(503).send({
          message: "Unable to generate download URL",
        });
      }
    },
  );
};
