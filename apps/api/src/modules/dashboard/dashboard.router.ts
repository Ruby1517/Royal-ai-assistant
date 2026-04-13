import { Router } from "express";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { dashboardListQuerySchema, dashboardWindowQuerySchema } from "./dashboard.schemas";
import {
  MANAGER_DASHBOARD_ROLES,
  buildDailySummary,
  getDelayedJobs,
  getEstimatesSummary,
  getJobsByStatusSummary,
  getManagerDashboardSummary,
  getMessagesSummary,
  getOverdueTasks,
  getWorkloadSummary,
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

    const [summary, delayedJobs, overdueTasks, jobsByStatus, workload] = await Promise.all([
      getManagerDashboardSummary(prisma, {
        recentWindowDays: windowQuery.days,
      }),
      getDelayedJobs(prisma, listQuery),
      getOverdueTasks(prisma, listQuery),
      getJobsByStatusSummary(prisma),
      getWorkloadSummary(prisma),
    ]);

    response.json(
      buildDailySummary({
        summary,
        delayedJobs,
        overdueTasks,
        jobsByStatus,
        workload,
      })
    );
  })
);
