import type { Job } from "bullmq";
import {
  DAILY_MANAGER_SUMMARY_JOB_NAME,
  runDailyManagerSummaryJob,
} from "../jobs/daily-manager-summary.job";

export async function processOperationsJob(job: Job) {
  if (!job.id) {
    throw new Error("Missing BullMQ job id.");
  }

  if (job.name === DAILY_MANAGER_SUMMARY_JOB_NAME) {
    await runDailyManagerSummaryJob(
      job.id,
      job.data as Parameters<typeof runDailyManagerSummaryJob>[1]
    );
    return;
  }

  throw new Error(`Unsupported operations job: ${job.name}`);
}
