import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

dotenv.config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
});

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PDF_OUTPUT_DIR: z.string().min(1).default("output/pdfs"),
  // Cloudflare R2
  R2_ACCOUNT_ID: z.string().trim().min(1),

  R2_ACCESS_KEY_ID: z.string().min(1),

  R2_SECRET_ACCESS_KEY: z.string().min(1),

  R2_BUCKET_NAME: z.string().trim().min(1).default("docus-cdn"),

  R2_UPLOAD_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(300000)
    .default(30000),

  REDIS_HOST: z.string().min(1).default("127.0.0.1"),

  REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),

  REDIS_PASSWORD: z.string().min(1),

  REDIS_DB: z.coerce.number().int().min(0).default(0),

  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(1),
});

export const env = envSchema.parse(process.env);
