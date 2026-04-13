import { randomUUID } from "node:crypto";
import type { PrismaClient, Role } from "@prisma/client";
import { type RequestHandler, Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { logger } from "../../common/logger/logger";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { aiQueue } from "../../services/queue/queues";
import {
  buildS3ObjectUrl,
  createPresignedViewUrl,
  getSignedReadUrlExpiresAt,
  headStoredObject,
} from "../../services/s3/storage";
import { createEstimateSchema } from "../estimates/estimate.schemas";
import {
  ESTIMATE_READ_ROLES,
  ESTIMATE_WRITE_ROLES,
  buildEstimateCreatedMetadata,
  buildEstimateNumber,
  buildEstimatePrefillSummary,
  calculateEstimateTotals,
  estimateListSelect,
  serializeEstimate,
} from "../estimates/estimates.service";
import {
  JOB_MEDIA_READ_ROLES,
  assertReadableMediaFileKey,
  buildSignedMediaReadPayload,
} from "../media/media-read.service";
import { createJobMessagesRouter } from "../messages/job-messages.router";
import { createJobTasksRouter } from "../tasks/job-tasks.router";
import { registerMediaSchema } from "../uploads/uploads.schemas";
import { mediaReadUrlsQuerySchema } from "../uploads/uploads.schemas";
import {
  JOB_MEDIA_UPLOAD_ROLES,
  assertJobExistsForMedia,
  assertJobMediaUploadAccess,
  assertMediaKeyMatchesJob,
  buildMediaCreatedMetadata,
  mediaFileSelect,
  serializeMediaFile,
} from "../uploads/uploads.service";
import {
  AI_INTAKE_SUMMARY_TRIGGER_ROLES,
  aiIntakeSummaryRunParamsSchema,
} from "./ai-intake-summary.schemas";
import {
  AI_INTAKE_SUMMARY_AGENT_NAME,
  AI_QUEUE_JOB_NAME,
  AI_READ_ROLES,
  aiRunSelect,
  buildQueuedAiJobPayload,
  findLatestAiQueueJob,
  findLatestAiRun,
  logAiQueueEvent,
  serializeAiQueueJob,
  serializeAiRun,
} from "./ai-intake-summary.service";
import { upsertDamageReportSchema } from "./damage-report.schemas";
import {
  DAMAGE_REPORT_APPROVE_ROLES,
  DAMAGE_REPORT_WRITE_ROLES,
  buildDamageReportApprovedMetadata,
  buildDamageReportCreatedMetadata,
  buildDamageReportUpdateMetadata,
  damageReportSelect,
  serializeDamageReport,
} from "./damage-report.service";
import {
  assignJobSchema,
  createJobSchema,
  jobIdParamsSchema,
  jobsListQuerySchema,
  updateJobSchema,
  updateJobStatusSchema,
} from "./job.schemas";
import {
  ACTIVE_JOB_STATUSES,
  JOB_ASSIGN_ROLES,
  JOB_READ_ROLES,
  JOB_STATUS_ROLES,
  JOB_WRITE_ROLES,
  activityLogSelect,
  assertAssignableUser,
  assertCustomerVehicleMatch,
  assertJobReadAccess,
  assertJobStatusAccess,
  buildAssignmentMetadata,
  buildJobCreatedMetadata,
  buildJobListWhere,
  buildJobUpdateMetadata,
  buildStatusMetadata,
  generateJobNumber,
  jobDetailSelect,
  jobSummarySelect,
  serializeActivityLog,
  serializeJob,
  validateJobStatusTransition,
} from "./jobs.service";

type JobsRouterDependencies = {
  prismaClient?: PrismaClient;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
  storageService?: {
    buildS3ObjectUrl: typeof buildS3ObjectUrl;
    createPresignedViewUrl: typeof createPresignedViewUrl;
    getSignedReadUrlExpiresAt: typeof getSignedReadUrlExpiresAt;
    headStoredObject: typeof headStoredObject;
  };
  aiQueueService?: Pick<typeof aiQueue, "add">;
};

const JOB_OPTION_ROLES: Role[] = ["owner", "manager", "front_desk", "estimator"];

export function createJobsRouter(dependencies: JobsRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const storageService = dependencies.storageService ?? {
    buildS3ObjectUrl,
    createPresignedViewUrl,
    getSignedReadUrlExpiresAt,
    headStoredObject,
  };
  const aiQueueService = dependencies.aiQueueService ?? aiQueue;
  const jobsRouter = Router();

  jobsRouter.use(authMiddleware);
  jobsRouter.use("/:id/messages", createJobMessagesRouter(dependencies));
  jobsRouter.use("/:id/tasks", createJobTasksRouter(dependencies));

  jobsRouter.get(
    "/",
    roleGuard(...JOB_READ_ROLES),
    asyncHandler(async (request, response) => {
      const {
        page,
        pageSize,
        status,
        priority,
        assignedEstimatorId,
        assignedTechnicianId,
        search,
      } = jobsListQuerySchema.parse(request.query);
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const where = buildJobListWhere({
        actorRole: actor.role,
        actorUserId: actor.id,
        status,
        priority,
        assignedEstimatorId,
        assignedTechnicianId,
        search,
      });
      const skip = (page - 1) * pageSize;

      const [jobs, total] = await Promise.all([
        prismaClient.job.findMany({
          where,
          skip,
          take: pageSize,
          orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
          select: jobSummarySelect,
        }),
        prismaClient.job.count({ where }),
      ]);

      response.json({
        jobs: jobs.map(serializeJob),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      });
    })
  );

  jobsRouter.get(
    "/options",
    roleGuard(...JOB_OPTION_ROLES),
    asyncHandler(async (_request, response) => {
      const [customers, estimators, technicians] = await Promise.all([
        prismaClient.customer.findMany({
          orderBy: [{ updatedAt: "desc" }],
          take: 100,
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        }),
        prismaClient.user.findMany({
          where: {
            isActive: true,
            role: { in: ["owner", "manager", "estimator"] },
          },
          orderBy: [{ fullName: "asc" }],
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        }),
        prismaClient.user.findMany({
          where: {
            isActive: true,
            role: { in: ["owner", "manager", "technician"] },
          },
          orderBy: [{ fullName: "asc" }],
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        }),
      ]);

      response.json({
        customers,
        estimators,
        technicians,
        statusOptions: [
          "new_lead",
          ...ACTIVE_JOB_STATUSES.filter((status) => status !== "new_lead"),
          "closed",
        ],
        priorityOptions: ["low", "normal", "high", "urgent"],
        sourceOptions: ["website", "phone", "walk_in", "referral", "insurance"],
      });
    })
  );

  jobsRouter.post(
    "/",
    roleGuard(...JOB_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const input = createJobSchema.parse(request.body);
      await assertCustomerVehicleMatch(prismaClient, input.customerId, input.vehicleId);
      await assertAssignableUser(prismaClient, input.assignedEstimatorId, "estimator");
      await assertAssignableUser(prismaClient, input.assignedTechnicianId, "technician");

      const id = randomUUID();
      const createdAt = new Date();
      const jobNumber = generateJobNumber(id, createdAt);

      const job = await prismaClient.$transaction(async (tx) => {
        const createdJob = await tx.job.create({
          data: {
            id,
            jobNumber,
            customerId: input.customerId,
            vehicleId: input.vehicleId,
            assignedEstimatorId: input.assignedEstimatorId ?? null,
            assignedTechnicianId: input.assignedTechnicianId ?? null,
            status: input.status,
            priority: input.priority,
            source: input.source,
            intakeNotes: input.intakeNotes,
            scheduledAt: input.scheduledAt ?? null,
            etaDate: input.etaDate ?? null,
            actualCompletionDate: input.actualCompletionDate ?? null,
            createdById: actor.id,
            createdAt,
          },
          select: jobDetailSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId: createdJob.id,
            userId: actor.id,
            action: "job.created",
            entityType: "job",
            entityId: createdJob.id,
            metadata: buildJobCreatedMetadata({
              jobNumber,
              customerId: input.customerId,
              vehicleId: input.vehicleId,
              status: input.status,
              priority: input.priority,
              source: input.source,
            }),
          },
        });

        return createdJob;
      });

      response.status(201).json({
        job: serializeJob(job),
      });
    })
  );

  jobsRouter.get(
    "/:id/timeline",
    roleGuard(...JOB_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      const timeline = await prismaClient.activityLog.findMany({
        where: {
          jobId: id,
        },
        orderBy: [{ createdAt: "desc" }],
        select: activityLogSelect,
      });

      response.json({
        timeline: timeline.map(serializeActivityLog),
      });
    })
  );

  jobsRouter.get(
    "/:id/media/read-urls",
    roleGuard(...JOB_MEDIA_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const { imagesOnly } = mediaReadUrlsQuerySchema.parse(request.query);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);
      logger.info("Generating batch signed job media read URLs.", {
        jobId: id,
        actorId: actor.id,
        imagesOnly,
      });

      const mediaFiles = await prismaClient.mediaFile.findMany({
        where: {
          jobId: id,
          ...(imagesOnly ? { fileType: { in: ["image/jpeg", "image/png", "image/webp"] } } : {}),
        },
        orderBy: [{ createdAt: "desc" }],
        select: {
          id: true,
          fileKey: true,
          fileType: true,
          category: true,
        },
      });

      try {
        const items = await Promise.all(
          mediaFiles.map(async (media) => {
            assertReadableMediaFileKey(media.fileKey);

            const [readUrl, expiresAt] = await Promise.all([
              storageService.createPresignedViewUrl(media.fileKey),
              Promise.resolve(storageService.getSignedReadUrlExpiresAt()),
            ]);

            return buildSignedMediaReadPayload({
              mediaId: media.id,
              fileType: media.fileType,
              category: media.category,
              readUrl,
              expiresAt,
            });
          })
        );

        response.json({ items });
      } catch (error) {
        logger.error("Batch signed job media read URL generation failed.", {
          jobId: id,
          actorId: actor.id,
          imagesOnly,
        });
        throw new HttpError(502, "Job media read URLs could not be generated.");
      }
    })
  );

  jobsRouter.get(
    "/:id/media",
    roleGuard(...JOB_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      const mediaFiles = await prismaClient.mediaFile.findMany({
        where: {
          jobId: id,
        },
        orderBy: [{ createdAt: "desc" }],
        select: mediaFileSelect,
      });

      const media = mediaFiles.map((mediaFile) => serializeMediaFile(mediaFile));

      response.json({
        media,
      });
    })
  );

  jobsRouter.post(
    "/:id/media",
    roleGuard(...JOB_MEDIA_UPLOAD_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const input = registerMediaSchema.parse(request.body);
      const job = await assertJobExistsForMedia(prismaClient, id);

      assertJobMediaUploadAccess(actor, job, input.category);
      assertMediaKeyMatchesJob({
        jobId: id,
        category: input.category,
        fileKey: input.fileKey,
      });

      const objectHead = await storageService.headStoredObject(input.fileKey).catch(() => {
        throw new HttpError(400, "Uploaded file not found in storage.");
      });

      if (objectHead.ContentType !== input.fileType) {
        throw new HttpError(400, "Uploaded file type does not match the registered media type.");
      }

      const mediaFile = await prismaClient.$transaction(async (tx) => {
        const createdMediaFile = await tx.mediaFile.create({
          data: {
            jobId: id,
            uploadedById: actor.id,
            fileKey: input.fileKey,
            fileUrl: storageService.buildS3ObjectUrl(input.fileKey),
            fileType: input.fileType,
            category: input.category,
            caption: input.caption ?? null,
          },
          select: mediaFileSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId: id,
            userId: actor.id,
            action: "media.registered",
            entityType: "media_file",
            entityId: createdMediaFile.id,
            metadata: buildMediaCreatedMetadata({
              mediaId: createdMediaFile.id,
              fileKey: createdMediaFile.fileKey,
              fileType: createdMediaFile.fileType,
              category: createdMediaFile.category,
            }),
          },
        });

        return createdMediaFile;
      });

      response.status(201).json({
        media: serializeMediaFile(mediaFile),
      });
    })
  );

  jobsRouter.get(
    "/:id/ai/intake-summary",
    roleGuard(...AI_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = aiIntakeSummaryRunParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
          aiIntakeSummary: true,
          aiIntakeSummaryDraft: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      const [latestQueueJob, latestRun] = await Promise.all([
        findLatestAiQueueJob(prismaClient, id),
        findLatestAiRun(prismaClient, id),
      ]);

      response.json({
        summary: job.aiIntakeSummaryDraft,
        narrativeSummary: job.aiIntakeSummary,
        latestQueueJob: latestQueueJob ? serializeAiQueueJob(latestQueueJob) : null,
        latestRun: latestRun ? serializeAiRun(latestRun) : null,
      });
    })
  );

  jobsRouter.get(
    "/:id/ai/runs",
    roleGuard(...AI_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = aiIntakeSummaryRunParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      const runs = await prismaClient.aiRun.findMany({
        where: {
          jobId: id,
          agentName: AI_INTAKE_SUMMARY_AGENT_NAME,
        },
        orderBy: [{ createdAt: "desc" }],
        take: 10,
        select: aiRunSelect,
      });

      response.json({
        runs: runs.map(serializeAiRun),
      });
    })
  );

  jobsRouter.post(
    "/:id/ai/intake-summary",
    roleGuard(...AI_INTAKE_SUMMARY_TRIGGER_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = aiIntakeSummaryRunParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      const jobRecord = await prismaClient.jobRecord.create({
        data: {
          queue: "ai",
          jobName: AI_QUEUE_JOB_NAME,
          payload: buildQueuedAiJobPayload({
            jobId: id,
            requestedById: actor.id,
          }),
        },
        select: {
          id: true,
          status: true,
          failedReason: true,
          createdAt: true,
          processedAt: true,
        },
      });

      await aiQueueService.add(
        AI_QUEUE_JOB_NAME,
        {
          jobId: id,
          requestedById: actor.id,
        },
        {
          jobId: jobRecord.id,
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 5_000,
          },
          removeOnComplete: 100,
          removeOnFail: 200,
        }
      );

      logAiQueueEvent("Queued AI intake summary generation.", {
        jobId: id,
        queueJobId: jobRecord.id,
        actorId: actor.id,
      });

      response.status(202).json({
        queued: true,
        latestQueueJob: serializeAiQueueJob(jobRecord),
      });
    })
  );

  jobsRouter.post(
    "/:id/ai/intake-summary/retry",
    roleGuard(...AI_INTAKE_SUMMARY_TRIGGER_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = aiIntakeSummaryRunParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      const jobRecord = await prismaClient.jobRecord.create({
        data: {
          queue: "ai",
          jobName: AI_QUEUE_JOB_NAME,
          payload: buildQueuedAiJobPayload({
            jobId: id,
            requestedById: actor.id,
          }),
        },
        select: {
          id: true,
          status: true,
          failedReason: true,
          createdAt: true,
          processedAt: true,
        },
      });

      await aiQueueService.add(
        AI_QUEUE_JOB_NAME,
        {
          jobId: id,
          requestedById: actor.id,
        },
        {
          jobId: jobRecord.id,
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 5_000,
          },
          removeOnComplete: 100,
          removeOnFail: 200,
        }
      );

      logAiQueueEvent("Queued AI intake summary retry.", {
        jobId: id,
        queueJobId: jobRecord.id,
        actorId: actor.id,
      });

      response.status(202).json({
        queued: true,
        latestQueueJob: serializeAiQueueJob(jobRecord),
      });
    })
  );

  jobsRouter.get(
    "/:id/damage-report",
    roleGuard(...JOB_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      const damageReport = await prismaClient.damageReport.findUnique({
        where: { jobId: id },
        select: damageReportSelect,
      });

      response.json({
        damageReport: damageReport ? serializeDamageReport(damageReport) : null,
      });
    })
  );

  jobsRouter.post(
    "/:id/damage-report",
    roleGuard(...DAMAGE_REPORT_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const input = upsertDamageReportSchema.parse(request.body);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      const existingReport = await prismaClient.damageReport.findUnique({
        where: { jobId: id },
        select: {
          id: true,
          severity: true,
          affectedAreas: true,
          humanSummary: true,
          estimatorNotes: true,
          approvedAt: true,
        },
      });

      const damageReport = await prismaClient.$transaction(async (tx) => {
        const savedReport = await tx.damageReport.upsert({
          where: { jobId: id },
          create: {
            jobId: id,
            severity: input.severity,
            affectedAreas: input.affectedAreas,
            humanSummary: input.humanSummary,
            estimatorNotes: input.estimatorNotes,
          },
          update: {
            severity: input.severity,
            affectedAreas: input.affectedAreas,
            humanSummary: input.humanSummary,
            estimatorNotes: input.estimatorNotes,
            approvedById: null,
            approvedAt: null,
          },
          select: damageReportSelect,
        });

        if (!existingReport) {
          await tx.activityLog.create({
            data: {
              jobId: id,
              userId: actor.id,
              action: "damage_report.created",
              entityType: "damage_report",
              entityId: savedReport.id,
              metadata: buildDamageReportCreatedMetadata({
                severity: input.severity,
                affectedAreas: input.affectedAreas,
              }),
            },
          });
        } else {
          const metadata = buildDamageReportUpdateMetadata(existingReport, savedReport);

          if (Object.keys(metadata).length > 0) {
            await tx.activityLog.create({
              data: {
                jobId: id,
                userId: actor.id,
                action: "damage_report.updated",
                entityType: "damage_report",
                entityId: savedReport.id,
                metadata,
              },
            });
          }
        }

        return savedReport;
      });

      response.status(existingReport ? 200 : 201).json({
        damageReport: serializeDamageReport(damageReport),
      });
    })
  );

  jobsRouter.post(
    "/:id/damage-report/approve",
    roleGuard(...DAMAGE_REPORT_APPROVE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      const existingReport = await prismaClient.damageReport.findUnique({
        where: { jobId: id },
        select: {
          id: true,
          approvedById: true,
          approvedAt: true,
        },
      });

      if (!existingReport) {
        throw new HttpError(404, "Damage report not found.");
      }

      if (existingReport.approvedAt && existingReport.approvedById === actor.id) {
        const damageReport = await prismaClient.damageReport.findUnique({
          where: { jobId: id },
          select: damageReportSelect,
        });

        if (!damageReport) {
          throw new HttpError(404, "Damage report not found.");
        }

        response.json({
          damageReport: serializeDamageReport(damageReport),
        });
        return;
      }

      if (existingReport.approvedAt) {
        const damageReport = await prismaClient.damageReport.findUnique({
          where: { jobId: id },
          select: damageReportSelect,
        });

        if (!damageReport) {
          throw new HttpError(404, "Damage report not found.");
        }

        response.json({
          damageReport: serializeDamageReport(damageReport),
        });
        return;
      }

      const approvedAt = new Date();
      const damageReport = await prismaClient.$transaction(async (tx) => {
        const approvedReport = await tx.damageReport.update({
          where: { jobId: id },
          data: {
            approvedById: actor.id,
            approvedAt,
          },
          select: damageReportSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId: id,
            userId: actor.id,
            action: "damage_report.approved",
            entityType: "damage_report",
            entityId: approvedReport.id,
            metadata: buildDamageReportApprovedMetadata({
              approvedById: actor.id,
              approvedAt,
            }),
          },
        });

        return approvedReport;
      });

      response.json({
        damageReport: serializeDamageReport(damageReport),
      });
    })
  );

  jobsRouter.get(
    "/:id/estimates",
    roleGuard(...ESTIMATE_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      const estimates = await prismaClient.estimate.findMany({
        where: {
          jobId: id,
        },
        orderBy: [{ version: "desc" }, { createdAt: "desc" }],
        select: estimateListSelect,
      });

      response.json({
        estimates: estimates.map(serializeEstimate),
      });
    })
  );

  jobsRouter.post(
    "/:id/estimates",
    roleGuard(...ESTIMATE_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const input = createEstimateSchema.parse(request.body);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          jobNumber: true,
          intakeNotes: true,
          aiIntakeSummary: true,
          damageReports: {
            take: 1,
            select: {
              humanSummary: true,
            },
          },
          estimates: {
            select: {
              id: true,
            },
            take: 1,
          },
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      if (job.estimates.length > 0) {
        throw new HttpError(
          409,
          "This job already has an estimate. Create a new version from the existing estimate."
        );
      }

      const totals = calculateEstimateTotals(input);
      const summary = input.summary?.trim()
        ? input.summary.trim()
        : buildEstimatePrefillSummary({
            intakeNotes: job.intakeNotes,
            damageReportHumanSummary: job.damageReports[0]?.humanSummary ?? null,
            aiNarrativeSummary: job.aiIntakeSummary,
          });

      const estimate = await prismaClient.$transaction(async (tx) => {
        const createdEstimate = await tx.estimate.create({
          data: {
            jobId: id,
            estimateNumber: buildEstimateNumber(job.jobNumber, 1),
            status: "draft",
            version: 1,
            laborAmount: totals.laborAmount,
            partsAmount: totals.partsAmount,
            paintAmount: totals.paintAmount,
            otherAmount: totals.otherAmount,
            totalAmount: totals.totalAmount,
            summary,
            createdById: actor.id,
          },
          select: estimateListSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId: id,
            userId: actor.id,
            action: "estimate.created",
            entityType: "estimate",
            entityId: createdEstimate.id,
            metadata: buildEstimateCreatedMetadata({
              estimateId: createdEstimate.id,
              estimateNumber: createdEstimate.estimateNumber,
              version: createdEstimate.version,
              status: createdEstimate.status,
              totalAmount: createdEstimate.totalAmount.toString(),
            }),
          },
        });

        return createdEstimate;
      });

      response.status(201).json({
        estimate: serializeEstimate(estimate),
      });
    })
  );

  jobsRouter.get(
    "/:id",
    roleGuard(...JOB_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id },
        select: jobDetailSelect,
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      response.json({
        job: serializeJob(job),
      });
    })
  );

  jobsRouter.patch(
    "/:id",
    roleGuard(...JOB_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const input = updateJobSchema.parse(request.body);
      const existingJob = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          priority: true,
          source: true,
          intakeNotes: true,
          scheduledAt: true,
          etaDate: true,
          actualCompletionDate: true,
        },
      });

      if (!existingJob) {
        throw new HttpError(404, "Job not found.");
      }

      const job = await prismaClient.$transaction(async (tx) => {
        const updatedJob = await tx.job.update({
          where: { id },
          data: {
            priority: input.priority,
            source: input.source,
            intakeNotes: input.intakeNotes,
            scheduledAt: input.scheduledAt ?? undefined,
            etaDate: input.etaDate ?? undefined,
            actualCompletionDate: input.actualCompletionDate ?? undefined,
          },
          select: jobDetailSelect,
        });

        const metadata = buildJobUpdateMetadata(existingJob, updatedJob);

        if (Object.keys(metadata).length > 0) {
          await tx.activityLog.create({
            data: {
              jobId: id,
              userId: actor.id,
              action: "job.updated",
              entityType: "job",
              entityId: id,
              metadata,
            },
          });
        }

        return updatedJob;
      });

      response.json({
        job: serializeJob(job),
      });
    })
  );

  jobsRouter.patch(
    "/:id/status",
    roleGuard(...JOB_STATUS_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const { status } = updateJobStatusSchema.parse(request.body);
      const existingJob = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          assignedTechnicianId: true,
        },
      });

      if (!existingJob) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, existingJob);
      assertJobStatusAccess(actor, existingJob, status);
      validateJobStatusTransition(existingJob.status, status);

      if (existingJob.status === status) {
        const unchangedJob = await prismaClient.job.findUnique({
          where: { id },
          select: jobDetailSelect,
        });

        if (!unchangedJob) {
          throw new HttpError(404, "Job not found.");
        }

        response.json({
          job: serializeJob(unchangedJob),
        });
        return;
      }

      const job = await prismaClient.$transaction(async (tx) => {
        const updatedJob = await tx.job.update({
          where: { id },
          data: { status },
          select: jobDetailSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId: id,
            userId: actor.id,
            action: "job.status_changed",
            entityType: "job",
            entityId: id,
            metadata: buildStatusMetadata({
              previousStatus: existingJob.status,
              nextStatus: status,
            }),
          },
        });

        return updatedJob;
      });

      response.json({
        job: serializeJob(job),
      });
    })
  );

  jobsRouter.post(
    "/:id/assign",
    roleGuard(...JOB_ASSIGN_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = jobIdParamsSchema.parse(request.params);
      const input = assignJobSchema.parse(request.body);
      const existingJob = await prismaClient.job.findUnique({
        where: { id },
        select: {
          id: true,
          assignedEstimatorId: true,
          assignedTechnicianId: true,
        },
      });

      if (!existingJob) {
        throw new HttpError(404, "Job not found.");
      }

      await assertAssignableUser(prismaClient, input.assignedEstimatorId, "estimator");
      await assertAssignableUser(prismaClient, input.assignedTechnicianId, "technician");

      const nextAssignedEstimatorId =
        input.assignedEstimatorId === undefined
          ? existingJob.assignedEstimatorId
          : input.assignedEstimatorId;
      const nextAssignedTechnicianId =
        input.assignedTechnicianId === undefined
          ? existingJob.assignedTechnicianId
          : input.assignedTechnicianId;

      const job = await prismaClient.$transaction(async (tx) => {
        const updatedJob = await tx.job.update({
          where: { id },
          data: {
            ...(input.assignedEstimatorId !== undefined
              ? { assignedEstimatorId: input.assignedEstimatorId }
              : {}),
            ...(input.assignedTechnicianId !== undefined
              ? { assignedTechnicianId: input.assignedTechnicianId }
              : {}),
          },
          select: jobDetailSelect,
        });

        if (
          existingJob.assignedEstimatorId !== nextAssignedEstimatorId ||
          existingJob.assignedTechnicianId !== nextAssignedTechnicianId
        ) {
          await tx.activityLog.create({
            data: {
              jobId: id,
              userId: actor.id,
              action: "job.assignment_changed",
              entityType: "job",
              entityId: id,
              metadata: buildAssignmentMetadata({
                previousEstimatorId: existingJob.assignedEstimatorId,
                nextEstimatorId: nextAssignedEstimatorId,
                previousTechnicianId: existingJob.assignedTechnicianId,
                nextTechnicianId: nextAssignedTechnicianId,
              }),
            },
          });
        }

        return updatedJob;
      });

      response.json({
        job: serializeJob(job),
      });
    })
  );

  return jobsRouter;
}

export const jobsRouter = createJobsRouter();
