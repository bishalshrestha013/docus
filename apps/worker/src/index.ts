import { createPdfWorker } from "./workers/pdf.worker.js";
import { env } from "./config/env.js";
import { r2Client } from "./lib/r2.js";

const worker = createPdfWorker();

let shuttingDown = false;

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  console.log(`[Worker] Received ${signal}. Shutting down...`);

  process.exitCode = exitCode;

  try {
    await worker.close();

    console.log("[Worker] Shutdown completed");
  } catch (error) {
    console.error("[Worker] Shutdown failed", error);

    process.exitCode = 1;
  } finally {
    r2Client.destroy();

    console.log("[Worker] R2 client destroyed");
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

console.log(`[Worker] Starting with concurrency: ${env.WORKER_CONCURRENCY}`);

void worker.run().catch((error) => {
  console.error("[Worker] Processing loop failed", error);

  return shutdown("worker-error", 1);
});
