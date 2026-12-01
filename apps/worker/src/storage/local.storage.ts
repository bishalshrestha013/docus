import { mkdir, writeFile, rename, rm } from "node:fs/promises";

import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

import type { LocalPdfResult } from "@docus/shared";

import { env } from "../config/env.js";

const projectRoot = fileURLToPath(new URL("../../../../", import.meta.url));

const outputDir = resolve(projectRoot, env.PDF_OUTPUT_DIR);

export async function savePdfLocally(
  jobId: string,
  pdfBuffer: Buffer,
): Promise<LocalPdfResult> {
  if (!/^[a-zA-Z0-9_-]+$/.test(jobId)) {
    throw new Error("Invalid job ID for file storage");
  }

  await mkdir(outputDir, {
    recursive: true,
    mode: 0o700,
  });

  const fileName = `job-${jobId}.pdf`;

  const filePath = join(outputDir, fileName);

  const tempPath = join(outputDir, `.${fileName}.${randomUUID()}.tmp`);

  try {
    await writeFile(tempPath, pdfBuffer, {
      flag: "wx",
      mode: 0o600,
    });

    await rename(tempPath, filePath);
  } catch (error) {
    await rm(tempPath, {
      force: true,
    }).catch(() => undefined);

    throw error;
  }

  return {
    storage: "local",
    fileName,
    contentType: "application/pdf",
    size: pdfBuffer.length,
  };
}
