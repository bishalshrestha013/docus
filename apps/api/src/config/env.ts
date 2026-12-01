import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

dotenv.config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
});

const envSchema = z.object({
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  BULL_BOARD_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),

  BULL_BOARD_USERNAME: z.string().optional(),

  BULL_BOARD_PASSWORD: z.string().optional(),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),

  RATE_LIMIT_PDF_CREATE: z.coerce.number().int().positive().default(5),

  RATE_LIMIT_PDF_STATUS: z.coerce.number().int().positive().default(60),

  RATE_LIMIT_PDF_EVENTS: z.coerce.number().int().positive().default(15),

  RATE_LIMIT_PDF_DOWNLOAD: z.coerce.number().int().positive().default(20),

  REDIS_HOST: z.string().min(1).default("127.0.0.1"),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),
  REDIS_PASSWORD: z.string().min(1),
  REDIS_DB: z.coerce.number().int().min(0).default(0),

  R2_ACCOUNT_ID: z.string().trim().min(1),

  R2_BUCKET_NAME: z.string().trim().min(1).default("pdf-service"),

  R2_READ_ACCESS_KEY_ID: z.string().min(1),

  R2_READ_SECRET_ACCESS_KEY: z.string().min(1),

  R2_DOWNLOAD_EXPIRES_IN: z.coerce.number().int().min(1).max(3600).default(300),
});

export const env = envSchema.parse(process.env);
