import { env } from "../env";
import { prisma } from "../prisma";
import {
  AI_INTAKE_SUMMARY_IMAGE_PROMPT_VERSION,
  AI_INTAKE_SUMMARY_PROMPT_VERSION,
  type AiIntakeSummaryContext,
  generateAiIntakeSummary,
} from "../services/ai/intake-summary";
import { logger } from "../services/logger/logger";
import { createSignedReadUrl } from "../services/s3/storage";

export type AiIntakeSummaryJobPayload = {
  jobId: string;
  requestedById: string;
};

function sanitizeAiFailureMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "AI intake summary generation failed.";

  if (/api key|unauthorized|authentication/i.test(message)) {
    return "AI provider authentication failed.";
  }

  if (/rate limit|quota|429/i.test(message)) {
    return "AI provider rate limit reached. Retry later.";
  }

  if (/timeout|timed out|network|fetch failed|ECONN|ENOTFOUND/i.test(message)) {
    return "AI provider request failed. Retry later.";
  }

  return message;
}

async function loadContext(jobId: string): Promise<AiIntakeSummaryContext> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      jobNumber: true,
      status: true,
      priority: true,
      source: true,
      intakeNotes: true,
      customer: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
      vehicle: {
        select: {
          year: true,
          make: true,
          model: true,
          color: true,
          plateNumber: true,
          vin: true,
        },
      },
      mediaFiles: {
        orderBy: [{ createdAt: "desc" }],
        select: {
          fileKey: true,
          category: true,
          caption: true,
          fileType: true,
          createdAt: true,
        },
      },
    },
  });

  if (!job) {
    throw new Error("Job not found.");
  }

  const damageReport = await prisma.damageReport.findUnique({
    where: { jobId },
    select: {
      severity: true,
      humanSummary: true,
      estimatorNotes: true,
      affectedAreas: true,
    },
  });

  const imageMedia = job.mediaFiles.filter((media) =>
    ["image/jpeg", "image/png", "image/webp"].includes(media.fileType)
  );

  let signedReadUrlsByKey = new Map<string, string>();

  if (imageMedia.length) {
    try {
      const signedEntries = await Promise.all(
        imageMedia.map(
          async (media) =>
            [media.fileKey, await createSignedReadUrl({ key: media.fileKey })] as const
        )
      );

      signedReadUrlsByKey = new Map(signedEntries);
    } catch (error) {
      logger.warn("AI intake summary image-access preparation failed. Continuing text-first.", {
        jobId,
        imageCount: imageMedia.length,
      });
    }
  }

  return {
    job: {
      id: job.id,
      jobNumber: job.jobNumber,
      status: job.status,
      priority: job.priority,
      source: job.source,
      intakeNotes: job.intakeNotes,
    },
    customer: job.customer,
    vehicle: job.vehicle,
    damageReport,
    media: job.mediaFiles.map((media) => ({
      category: media.category,
      caption: media.caption,
      fileType: media.fileType,
      createdAt: media.createdAt,
      readUrl: signedReadUrlsByKey.get(media.fileKey),
    })),
  };
}

export async function runAiIntakeSummaryJob(jobId: string, payload: AiIntakeSummaryJobPayload) {
  await prisma.jobRecord.update({
    where: { id: jobId },
    data: { status: "processing" },
  });

  logger.info("AI intake summary job started.", {
    jobId: payload.jobId,
    queueJobId: jobId,
  });

  let mediaCount = 0;
  let preparedImageCount = 0;

  try {
    const context = await loadContext(payload.jobId);
    mediaCount = context.media.length;
    preparedImageCount = context.media.filter((media) => typeof media.readUrl === "string").length;
    logger.info("AI intake summary image-access prepared.", {
      jobId: payload.jobId,
      queueJobId: jobId,
      preparedImageCount,
    });
    const result = await generateAiIntakeSummary(context);

    const aiRun = await prisma.$transaction(async (tx) => {
      await tx.job.update({
        where: { id: payload.jobId },
        data: {
          aiIntakeSummary: result.output.narrativeSummary,
          aiIntakeSummaryDraft: result.output,
        },
      });

      const createdAiRun = await tx.aiRun.create({
        data: {
          jobId: payload.jobId,
          agentName: "intake_summary",
          inputPayload: {
            model: result.model,
            promptVersion: result.promptVersion,
            jobId: payload.jobId,
            mediaCount: context.media.length,
            usedImageUrls: result.usedImageUrls,
            preparedImageCount: result.preparedImageCount,
          },
          outputPayload: result.output,
          status: "success",
          reviewRequired: true,
        },
        select: {
          id: true,
        },
      });

      await tx.activityLog.create({
        data: {
          jobId: payload.jobId,
          userId: payload.requestedById,
          action: "ai.intake_summary_generated",
          entityType: "ai_run",
          entityId: createdAiRun.id,
          metadata: {
            agentName: "intake_summary",
            model: result.model,
            reviewRequired: true,
          },
        },
      });

      return createdAiRun;
    });

    await prisma.jobRecord.update({
      where: { id: jobId },
      data: {
        status: "completed",
        processedAt: new Date(),
        result: {
          type: "generate_intake_summary",
          aiRunId: aiRun.id,
          narrativeSummary: result.output.narrativeSummary,
        },
      },
    });

    logger.info("AI intake summary job succeeded.", {
      jobId: payload.jobId,
      queueJobId: jobId,
      model: result.model,
      usedImageUrls: result.usedImageUrls,
      preparedImageCount: result.preparedImageCount,
    });
  } catch (error) {
    const safeMessage = sanitizeAiFailureMessage(error);

    await prisma.$transaction(async (tx) => {
      const failedAiRun = await tx.aiRun.create({
        data: {
          jobId: payload.jobId,
          agentName: "intake_summary",
          inputPayload: {
            model: env.OPENAI_INTAKE_SUMMARY_MODEL,
            promptVersion: preparedImageCount
              ? AI_INTAKE_SUMMARY_IMAGE_PROMPT_VERSION
              : AI_INTAKE_SUMMARY_PROMPT_VERSION,
            jobId: payload.jobId,
            mediaCount,
            usedImageUrls: false,
            preparedImageCount,
          },
          outputPayload: {
            errorMessage: safeMessage,
          },
          status: "failed",
          reviewRequired: true,
        },
        select: {
          id: true,
        },
      });

      await tx.jobRecord.update({
        where: { id: jobId },
        data: {
          status: "failed",
          failedReason: safeMessage,
          processedAt: new Date(),
          result: {
            type: "generate_intake_summary",
            aiRunId: failedAiRun.id,
            errorMessage: safeMessage,
          },
        },
      });

      await tx.activityLog.create({
        data: {
          jobId: payload.jobId,
          userId: payload.requestedById,
          action: "ai.intake_summary_failed",
          entityType: "ai_run",
          entityId: failedAiRun.id,
          metadata: {
            agentName: "intake_summary",
            errorMessage: safeMessage,
          },
        },
      });
    });

    logger.error("AI intake summary job failed.", {
      jobId: payload.jobId,
      queueJobId: jobId,
      errorMessage: safeMessage,
    });

    throw error;
  }
}
