import { Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { operationsQueue } from "../../services/queue/queues";
import {
  dashboardHistoryQuerySchema,
  dashboardListQuerySchema,
  dashboardWindowQuerySchema,
} from "./dashboard.schemas";
import {
  DAILY_MANAGER_SUMMARY_JOB_NAME,
  MANAGER_DASHBOARD_ROLES,
  buildDailySummary,
  buildOperationalDailySummary,
  buildQueuedDailySummaryJobPayload,
  getDelayedJobs,
  getEstimatesSummary,
  getJobsByStatusSummary,
  getManagerDashboardSummary,
  getMessagesSummary,
  getOverdueTasks,
  getWorkloadSummary,
  serializeStoredDailyManagerSummary,
} from "./dashboard.service";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);
dashboardRouter.use(requireRoles(...MANAGER_DASHBOARD_ROLES));

dashboardRouter.get(
  "/manager",
  asyncHandler(async (request, response) => {
    const query = dashboardWindowQuerySchema.parse(request.query);
    const summary = await getManagerDashboardSummary(prisma, {
      recentWindowDays: query.days,
    });

    response.json(summary);
  })
);

dashboardRouter.get(
  "/jobs-by-status",
  asyncHandler(async (_request, response) => {
    const statusSummary = await getJobsByStatusSummary(prisma);
    response.json(statusSummary);
  })
);

dashboardRouter.get(
  "/delays",
  asyncHandler(async (request, response) => {
    const query = dashboardListQuerySchema.parse(request.query);
    const delayedJobs = await getDelayedJobs(prisma, query);
    response.json(delayedJobs);
  })
);

dashboardRouter.get(
  "/overdue-tasks",
  asyncHandler(async (request, response) => {
    const query = dashboardListQuerySchema.parse(request.query);
    const overdueTasks = await getOverdueTasks(prisma, query);
    response.json(overdueTasks);
  })
);

dashboardRouter.get(
  "/estimates-summary",
  asyncHandler(async (_request, response) => {
    const summary = await getEstimatesSummary(prisma);
    response.json(summary);
  })
);

dashboardRouter.get(
  "/messages-summary",
  asyncHandler(async (request, response) => {
    const query = dashboardWindowQuerySchema.parse(request.query);
    const summary = await getMessagesSummary(prisma, {
      recentWindowDays: query.days,
    });
    response.json(summary);
  })
);

dashboardRouter.get(
  "/workload",
  asyncHandler(async (_request, response) => {
    const workload = await getWorkloadSummary(prisma);
    response.json(workload);
  })
);

dashboardRouter.get(
  "/daily-summary",
  asyncHandler(async (request, response) => {
    const windowQuery = dashboardWindowQuerySchema.parse(request.query);
    const listQuery = dashboardListQuerySchema.parse(request.query);
    const summary = await buildOperationalDailySummary(prisma, {
      page: listQuery.page,
      pageSize: listQuery.pageSize,
      recentWindowDays: windowQuery.days,
    });

    response.json(summary);
  })
);

dashboardRouter.get(
  "/daily-summary/latest",
  asyncHandler(async (_request, response) => {
    const latest = await prisma.dailyManagerSummary.findFirst({
      orderBy: [{ generatedAt: "desc" }],
    });

    response.json({
      summary: latest ? serializeStoredDailyManagerSummary(latest) : null,
    });
  })
);

dashboardRouter.get(
  "/daily-summary/history",
  asyncHandler(async (request, response) => {
    const query = dashboardHistoryQuerySchema.parse(request.query);
    const summaries = await prisma.dailyManagerSummary.findMany({
      orderBy: [{ generatedAt: "desc" }],
      take: query.limit,
    });

    response.json({
      summaries: summaries.map(serializeStoredDailyManagerSummary),
    });
  })
);

dashboardRouter.post(
  "/daily-summary/trigger",
  asyncHandler(async (request, response) => {
    const actor = request.auth?.user;

    if (!actor) {
      throw new HttpError(401, "Authentication required.");
    }

    const jobRecord = await prisma.jobRecord.create({
      data: {
        queue: "operations",
        jobName: DAILY_MANAGER_SUMMARY_JOB_NAME,
        payload: buildQueuedDailySummaryJobPayload({
          requestedById: actor.id,
          source: "manual",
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

    try {
      await operationsQueue.add(DAILY_MANAGER_SUMMARY_JOB_NAME, {
        requestedById: actor.id,
        source: "manual",
        jobRecordId: jobRecord.id,
      });
    } catch (error) {
      await prisma.jobRecord.update({
        where: { id: jobRecord.id },
        data: {
          status: "failed",
          failedReason: error instanceof Error ? error.message : "Failed to queue daily summary.",
          processedAt: new Date(),
        },
      });
      throw error;
    }

    response.status(202).json({
      queued: true,
      latestQueueJob: {
        id: jobRecord.id,
        status: jobRecord.status,
        failedReason: jobRecord.failedReason,
        createdAt: jobRecord.createdAt.toISOString(),
        processedAt: jobRecord.processedAt?.toISOString() ?? null,
      },
    });
  })
);
