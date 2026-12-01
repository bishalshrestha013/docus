import { PutObjectCommand } from "@aws-sdk/client-s3";

import type { PdfFileResult } from "@docus/shared";

import { env } from "../config/env.js";
import { r2Client } from "../lib/r2.js";

export async function uploadPdfToR2(
  jobId: string,
  pdfBuffer: Buffer,
): Promise<PdfFileResult> {
  if (!/^[a-zA-Z0-9_-]+$/.test(jobId)) {
    throw new Error("Invalid job ID for object storage");
  }

  const key = `pdfs/${jobId}/document.pdf`;

  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,

    Key: key,

    Body: pdfBuffer,

    ContentType: "application/pdf",

    ContentLength: pdfBuffer.length,

    ContentDisposition: 'inline; filename="document.pdf"',
  });

  const response = await r2Client.send(command, {
    abortSignal: AbortSignal.timeout(env.R2_UPLOAD_TIMEOUT_MS),
  });

  console.log(`[R2] Uploaded ${key}`, {
    etag: response.ETag,
    size: pdfBuffer.length,
  });

  return {
    bucket: env.R2_BUCKET_NAME,
    key,
    contentType: "application/pdf",
    size: pdfBuffer.length,
  };
}
