import { Worker } from "bullmq";
import { prisma } from "./prisma";
import { processAiJob } from "./processors/ai.processor";
import { processMessageJob } from "./processors/message.processor";
import { createRedisConnection } from "./redis";
import { logger } from "./services/logger/logger";

const messageConnection = createRedisConnection();
const aiConnection = createRedisConnection();

const messageWorker = new Worker("notifications", processMessageJob, {
  connection: messageConnection,
});

const aiWorker = new Worker("ai", processAiJob, {
  connection: aiConnection,
});

async function markFailure(jobId: string | undefined, error: Error) {
  if (!jobId) {
    return;
  }

  await prisma.jobRecord.update({
    where: { id: jobId },
    data: {
      status: "failed",
      failedReason: error.message,
      processedAt: new Date(),
    },
  });
}

messageWorker.on("failed", async (job, error) => {
  await markFailure(job?.id, error);
});

aiWorker.on("failed", async (job, error) => {
  await markFailure(job?.id, error);
});

async function shutdown() {
  await Promise.all([
    messageWorker.close(),
    aiWorker.close(),
    messageConnection.quit(),
    aiConnection.quit(),
    prisma.$disconnect(),
  ]);
}

process.on("SIGINT", () => {
  void shutdown().finally(() => process.exit(0));
});

process.on("SIGTERM", () => {
  void shutdown().finally(() => process.exit(0));
});

logger.info("Worker is listening on BullMQ queues: notifications, ai");
