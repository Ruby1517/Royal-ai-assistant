import type { AiRunStatus, Prisma, PrismaClient, Role } from "@prisma/client";
import { logger } from "../../common/logger/logger";
import type { AiIntakeSummaryOutput } from "./ai-intake-summary.schemas";

export const AI_INTAKE_SUMMARY_AGENT_NAME = "intake_summary";
export const AI_QUEUE_JOB_NAME = "generate_intake_summary";
export const AI_READ_ROLES: Role[] = ["owner", "manager", "front_desk", "estimator", "technician"];

export const aiSummaryJobRecordSelect = {
  id: true,
  status: true,
  failedReason: true,
  createdAt: true,
  processedAt: true,
} satisfies Prisma.JobRecordSelect;

export const aiRunSelect = {
  id: true,
  jobId: true,
  agentName: true,
  outputPayload: true,
  status: true,
  reviewRequired: true,
  createdAt: true,
} satisfies Prisma.AiRunSelect;

export function normalizeAiIntakeSummaryOutput(
  output: AiIntakeSummaryOutput
): AiIntakeSummaryOutput {
  return {
    ...output,
    narrativeSummary: output.narrativeSummary.trim(),
    affectedAreasSuggestion: Array.from(new Set(output.affectedAreasSuggestion)),
    missingInfo: Array.from(new Set(output.missingInfo.map((item) => item.trim()))).filter(Boolean),
    confidenceNotes: output.confidenceNotes.trim(),
  };
}

export function serializeAiRun(run: {
  id: string;
  jobId: string | null;
  agentName: string;
  outputPayload: Prisma.JsonValue | null;
  status: AiRunStatus;
  reviewRequired: boolean;
  createdAt: Date;
}) {
  const outputPayload =
    run.outputPayload && typeof run.outputPayload === "object" && !Array.isArray(run.outputPayload)
      ? run.outputPayload
      : null;

  return {
    id: run.id,
    jobId: run.jobId,
    agentName: run.agentName,
    status: run.status,
    reviewRequired: run.reviewRequired,
    createdAt: run.createdAt.toISOString(),
    outputPayload,
  };
}

export function serializeAiQueueJob(jobRecord: {
  id: string;
  status: string;
  failedReason: string | null;
  createdAt: Date;
  processedAt: Date | null;
}) {
  return {
    id: jobRecord.id,
    status: jobRecord.status,
    failedReason: jobRecord.failedReason,
    createdAt: jobRecord.createdAt.toISOString(),
    processedAt: jobRecord.processedAt?.toISOString() ?? null,
  };
}

export async function findLatestAiQueueJob(
  prismaClient: Pick<PrismaClient, "jobRecord">,
  jobId: string
) {
  return prismaClient.jobRecord.findFirst({
    where: {
      queue: "ai",
      jobName: AI_QUEUE_JOB_NAME,
      payload: {
        path: ["jobId"],
        equals: jobId,
      },
    },
    orderBy: [{ createdAt: "desc" }],
    select: aiSummaryJobRecordSelect,
  });
}

export async function findLatestAiRun(prismaClient: Pick<PrismaClient, "aiRun">, jobId: string) {
  return prismaClient.aiRun.findFirst({
    where: {
      jobId,
      agentName: AI_INTAKE_SUMMARY_AGENT_NAME,
    },
    orderBy: [{ createdAt: "desc" }],
    select: aiRunSelect,
  });
}

export function buildAiRunInputPayload(input: {
  model: string;
  promptVersion: string;
  jobId: string;
  mediaCount: number;
  usedImageUrls: boolean;
}) {
  return {
    model: input.model,
    promptVersion: input.promptVersion,
    jobId: input.jobId,
    mediaCount: input.mediaCount,
    usedImageUrls: input.usedImageUrls,
  } satisfies Prisma.InputJsonObject;
}

export function buildAiRunFailureOutput(errorMessage: string) {
  return {
    errorMessage,
  } satisfies Prisma.InputJsonObject;
}

export function buildQueuedAiJobPayload(input: { jobId: string; requestedById: string }) {
  return {
    type: AI_QUEUE_JOB_NAME,
    jobId: input.jobId,
    requestedById: input.requestedById,
  } satisfies Prisma.InputJsonObject;
}

export function logAiQueueEvent(
  message: string,
  input: {
    jobId: string;
    queueJobId?: string;
    actorId?: string;
    model?: string;
  }
) {
  logger.info(message, input);
}
