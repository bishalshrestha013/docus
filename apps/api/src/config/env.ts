
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

dotenv.config({
  path: fileURLToPath(
    new URL("../../.env", import.meta.url)
  ),
});

const envSchema = z.object({
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(3000),
    BULL_BOARD_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),

    BULL_BOARD_USERNAME: z.string().optional(),

    BULL_BOARD_PASSWORD: z.string().optional(),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  REDIS_HOST: z.string().min(1).default("127.0.0.1"),
  REDIS_PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(6379),
  REDIS_PASSWORD: z.string().min(1),
  REDIS_DB: z.coerce
    .number()
    .int()
    .min(0)
    .default(0),
});

export const env = envSchema.parse(process.env);
