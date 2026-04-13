import { Worker } from "bullmq";
import { env } from "./env";
import { DAILY_MANAGER_SUMMARY_JOB_NAME } from "./jobs/daily-manager-summary.job";
import { prisma } from "./prisma";
import { processAiJob } from "./processors/ai.processor";
import { processMessageJob } from "./processors/message.processor";
import { processOperationsJob } from "./processors/operations.processor";
import { closeOperationsQueue, operationsQueue } from "./queues/operations.queue";
import { createRedisConnection } from "./redis";
import { logger } from "./services/logger/logger";

const messageConnection = createRedisConnection();
const aiConnection = createRedisConnection();
const operationsConnection = createRedisConnection();

const messageWorker = new Worker("notifications", processMessageJob, {
  connection: messageConnection,
});

const aiWorker = new Worker("ai", processAiJob, {
  connection: aiConnection,
});

const operationsWorker = new Worker("operations", processOperationsJob, {
  connection: operationsConnection,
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

operationsWorker.on("failed", async (job, error) => {
  await markFailure(job?.data?.jobRecordId, error);
});

async function scheduleDailyManagerSummary() {
  await operationsQueue.add(
    DAILY_MANAGER_SUMMARY_JOB_NAME,
    {
      source: "scheduled",
    },
    {
      jobId: "daily-manager-summary-repeatable",
      repeat: {
        pattern: env.DAILY_MANAGER_SUMMARY_CRON,
      },
      removeOnComplete: 20,
      removeOnFail: 20,
    }
  );
}

async function shutdown() {
  await Promise.all([
    messageWorker.close(),
    aiWorker.close(),
    operationsWorker.close(),
    messageConnection.quit(),
    aiConnection.quit(),
    operationsConnection.quit(),
    closeOperationsQueue(),
    prisma.$disconnect(),
  ]);
}

process.on("SIGINT", () => {
  void shutdown().finally(() => process.exit(0));
});

process.on("SIGTERM", () => {
  void shutdown().finally(() => process.exit(0));
});

void scheduleDailyManagerSummary()
  .then(() => {
    logger.info("Worker is listening on BullMQ queues: notifications, ai, operations", {
      dailyManagerSummaryCron: env.DAILY_MANAGER_SUMMARY_CRON,
    });
  })
  .catch((error) => {
    logger.error("Failed to register daily manager summary schedule.", {
      dailyManagerSummaryCron: env.DAILY_MANAGER_SUMMARY_CRON,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    process.exit(1);
  });
