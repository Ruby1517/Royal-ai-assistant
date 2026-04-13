import type { Job } from "bullmq";
import { runAiDailySummaryJob } from "../jobs/ai-daily-summary.job";
import { runAiEstimateDraftJob } from "../jobs/ai-estimate-draft.job";
import { runAiIntakeSummaryJob } from "../jobs/ai-intake-summary.job";

export async function processAiJob(job: Job) {
  if (!job.id) {
    throw new Error("Missing BullMQ job id.");
  }

  if (
    job.name === "generate_intake_summary" ||
    job.name === "generate-text" ||
    job.name === "ai-intake-summary"
  ) {
    await runAiIntakeSummaryJob(job.id, job.data as Parameters<typeof runAiIntakeSummaryJob>[1]);
    return;
  }

  if (job.name === "ai-estimate-draft") {
    await runAiEstimateDraftJob(job.id, job.data as Parameters<typeof runAiEstimateDraftJob>[1]);
    return;
  }

  if (job.name === "ai-daily-summary") {
    await runAiDailySummaryJob(job.id, job.data as Parameters<typeof runAiDailySummaryJob>[1]);
    return;
  }

  throw new Error(`Unsupported AI job: ${job.name}`);
}
