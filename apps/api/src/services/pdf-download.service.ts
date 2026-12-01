import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import type { PdfFileResult } from "@docus/shared";

import { env } from "../config/env.js";
import { r2Client } from "../lib/r2.js";

export async function generatePdfDownloadUrl(file: PdfFileResult) {
  const expiresIn = env.R2_DOWNLOAD_EXPIRES_IN;

  const signingDate = new Date();

  const command = new GetObjectCommand({
    Bucket: file.bucket,
    Key: file.key,
  });

  const downloadUrl = await getSignedUrl(r2Client, command, {
    expiresIn,
    signingDate,
  });

  const expiresAt = new Date(
    signingDate.getTime() + expiresIn * 1000,
  ).toISOString();

  return {
    downloadUrl,
    expiresIn,
    expiresAt,
  };
}
