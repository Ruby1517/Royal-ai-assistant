import type { Job } from "bullmq";
import { runSendEmailJob } from "../jobs/send-email.job";
import { runSendSmsJob } from "../jobs/send-sms.job";

export async function processMessageJob(job: Job) {
  if (!job.id) {
    throw new Error("Missing BullMQ job id.");
  }

  if (job.name === "send_email") {
    await runSendEmailJob(job.id, job.data as Parameters<typeof runSendEmailJob>[1]);
    return;
  }

  if (job.name === "send_sms") {
    await runSendSmsJob(job.id, job.data as Parameters<typeof runSendSmsJob>[1]);
    return;
  }

  throw new Error(`Unsupported message job: ${job.name}`);
}
