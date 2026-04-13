import { prisma } from "../prisma";
import { logger } from "../services/logger/logger";

export const DAILY_MANAGER_SUMMARY_JOB_NAME = "generate_daily_manager_summary";
const RECENT_WINDOW_DAYS = 7;
const WAITING_APPROVAL_STALE_DAYS = 2;
const WAITING_PARTS_STALE_DAYS = 3;
const INACTIVE_JOB_RISK_DAYS = 5;
const INACTIVITY_RISK_STATUSES = [
  "new_lead",
  "scheduled",
  "vehicle_arrived",
  "inspection_complete",
  "estimate_prepared",
  "in_repair",
  "paint",
  "reassembly",
  "quality_check",
  "ready_for_pickup",
] as const;

export type DailyManagerSummaryJobPayload = {
  requestedById?: string | null;
  source: "manual" | "scheduled";
  jobRecordId?: string | null;
};

type RunDailyManagerSummaryDependencies = {
  prismaClient?: typeof prisma;
};

function getDates(now = new Date()) {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const recentWindowStart = new Date(now);
  recentWindowStart.setDate(recentWindowStart.getDate() - RECENT_WINDOW_DAYS);

  const waitingApprovalCutoff = new Date(now);
  waitingApprovalCutoff.setDate(waitingApprovalCutoff.getDate() - WAITING_APPROVAL_STALE_DAYS);

  const waitingPartsCutoff = new Date(now);
  waitingPartsCutoff.setDate(waitingPartsCutoff.getDate() - WAITING_PARTS_STALE_DAYS);

  const inactivityCutoff = new Date(now);
  inactivityCutoff.setDate(inactivityCutoff.getDate() - INACTIVE_JOB_RISK_DAYS);

  return {
    now,
    startOfToday,
    recentWindowStart,
    waitingApprovalCutoff,
    waitingPartsCutoff,
    inactivityCutoff,
  };
}

function buildDailySummary(input: {
  generatedAt: Date;
  delayedJobs: number;
  waitingPartsJobs: number;
  waitingApprovalJobs: number;
  overdueTasks: number;
  draftEstimates: number;
  busiestStatus: { status: string; count: number } | null;
  mostLoadedUser: {
    fullName: string;
    delayedAssignedJobs: number;
    overdueAssignedTasks: number;
  } | null;
}) {
  const delayedCount = input.delayedJobs;
  const overdueTaskCount = input.overdueTasks;
  const waitingPartsCount = input.waitingPartsJobs;
  const waitingApprovalCount = input.waitingApprovalJobs;
  const draftEstimateCount = input.draftEstimates;

  let headline = "Shop operations look stable today.";

  if (delayedCount > 0) {
    headline = `${delayedCount} delayed job${delayedCount === 1 ? "" : "s"} need attention today.`;
  } else if (overdueTaskCount > 0) {
    headline = `${overdueTaskCount} overdue task${overdueTaskCount === 1 ? "" : "s"} need follow-up today.`;
  } else if (draftEstimateCount > 0) {
    headline = `${draftEstimateCount} draft estimate${draftEstimateCount === 1 ? "" : "s"} should be reviewed today.`;
  }

  const highlights = [
    waitingPartsCount > 0
      ? `${waitingPartsCount} job${waitingPartsCount === 1 ? "" : "s"} are waiting for parts.`
      : null,
    waitingApprovalCount > 0
      ? `${waitingApprovalCount} job${waitingApprovalCount === 1 ? "" : "s"} are waiting for approval.`
      : null,
    overdueTaskCount > 0
      ? `${overdueTaskCount} task${overdueTaskCount === 1 ? "" : "s"} are overdue.`
      : null,
    draftEstimateCount > 0
      ? `${draftEstimateCount} estimate${draftEstimateCount === 1 ? "" : "s"} are still drafts.`
      : null,
    input.busiestStatus && input.busiestStatus.count > 0
      ? `The busiest status is ${input.busiestStatus.status.replaceAll("_", " ")} with ${input.busiestStatus.count} job${input.busiestStatus.count === 1 ? "" : "s"}.`
      : null,
  ].filter((item): item is string => Boolean(item));

  const recommendedActions = [
    delayedCount > 0 ? "Review delayed jobs and confirm updated ETA dates." : null,
    waitingApprovalCount > 0 ? "Follow up on approvals that are holding the queue." : null,
    waitingPartsCount > 0 ? "Check parts orders and contact customers affected by delays." : null,
    overdueTaskCount > 0 ? "Reassign or unblock overdue tasks before end of day." : null,
    input.mostLoadedUser &&
    (input.mostLoadedUser.delayedAssignedJobs > 0 || input.mostLoadedUser.overdueAssignedTasks > 0)
      ? `Check workload for ${input.mostLoadedUser.fullName} and rebalance if needed.`
      : null,
  ].filter((item): item is string => Boolean(item));

  return {
    generatedAt: input.generatedAt.toISOString(),
    headline,
    highlights: highlights.length ? highlights : ["No major risks are flagged right now."],
    recommendedActions: recommendedActions.length
      ? recommendedActions
      : ["Keep active jobs moving and monitor new leads for follow-up."],
  };
}

export async function runDailyManagerSummaryJob(
  queueJobId: string,
  payload: DailyManagerSummaryJobPayload,
  dependencies: RunDailyManagerSummaryDependencies = {}
) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const {
    now,
    startOfToday,
    recentWindowStart,
    waitingApprovalCutoff,
    waitingPartsCutoff,
    inactivityCutoff,
  } = getDates();

  const delayedWhere = {
    status: { not: "closed" as const },
    OR: [
      {
        etaDate: {
          not: null,
          lt: startOfToday,
        },
      },
      {
        status: "waiting_approval" as const,
        updatedAt: {
          lt: waitingApprovalCutoff,
        },
      },
      {
        status: "waiting_parts" as const,
        updatedAt: {
          lt: waitingPartsCutoff,
        },
      },
      {
        status: {
          in: [...INACTIVITY_RISK_STATUSES],
        },
        updatedAt: {
          lt: inactivityCutoff,
        },
      },
    ],
  };

  let jobRecordId = payload.jobRecordId ?? null;

  if (!jobRecordId) {
    const jobRecord = await prismaClient.jobRecord.create({
      data: {
        queue: "operations",
        jobName: DAILY_MANAGER_SUMMARY_JOB_NAME,
        status: "processing",
        payload: {
          source: payload.source,
          requestedById: payload.requestedById ?? null,
          queueJobId,
        },
      },
      select: {
        id: true,
      },
    });
    jobRecordId = jobRecord.id;
  } else {
    await prismaClient.jobRecord.update({
      where: { id: jobRecordId },
      data: { status: "processing" },
    });
  }

  try {
    const [
      delayedJobs,
      waitingApprovalJobs,
      waitingPartsJobs,
      overdueTasks,
      draftEstimates,
      jobsByStatus,
      users,
      activeEstimatorJobs,
      activeTechnicianJobs,
      delayedEstimatorJobs,
      delayedTechnicianJobs,
      overdueAssignedTasks,
    ] = await Promise.all([
      prismaClient.job.count({ where: delayedWhere }),
      prismaClient.job.count({ where: { status: "waiting_approval" } }),
      prismaClient.job.count({ where: { status: "waiting_parts" } }),
      prismaClient.task.count({
        where: {
          dueDate: { lt: now },
          status: { not: "done" },
        },
      }),
      prismaClient.estimate.count({ where: { status: "draft" } }),
      prismaClient.job.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prismaClient.user.findMany({
        where: {
          isActive: true,
          role: { in: ["owner", "manager", "estimator", "technician"] },
        },
        orderBy: [{ fullName: "asc" }],
        select: {
          id: true,
          fullName: true,
        },
      }),
      prismaClient.job.groupBy({
        by: ["assignedEstimatorId"],
        where: {
          status: { not: "closed" },
          assignedEstimatorId: { not: null },
        },
        _count: { _all: true },
      }),
      prismaClient.job.groupBy({
        by: ["assignedTechnicianId"],
        where: {
          status: { not: "closed" },
          assignedTechnicianId: { not: null },
        },
        _count: { _all: true },
      }),
      prismaClient.job.groupBy({
        by: ["assignedEstimatorId"],
        where: {
          ...delayedWhere,
          assignedEstimatorId: { not: null },
        },
        _count: { _all: true },
      }),
      prismaClient.job.groupBy({
        by: ["assignedTechnicianId"],
        where: {
          ...delayedWhere,
          assignedTechnicianId: { not: null },
        },
        _count: { _all: true },
      }),
      prismaClient.task.groupBy({
        by: ["assignedToUserId"],
        where: {
          dueDate: { lt: now },
          status: { not: "done" },
          assignedToUserId: { not: null },
        },
        _count: { _all: true },
      }),
    ]);

    const activeAssignedJobs = new Map<string, number>();
    const delayedAssignedJobs = new Map<string, number>();
    const overdueTasksByUser = new Map<string, number>();

    for (const row of activeEstimatorJobs) {
      if (row.assignedEstimatorId) {
        activeAssignedJobs.set(
          row.assignedEstimatorId,
          (activeAssignedJobs.get(row.assignedEstimatorId) ?? 0) + row._count._all
        );
      }
    }

    for (const row of activeTechnicianJobs) {
      if (row.assignedTechnicianId) {
        activeAssignedJobs.set(
          row.assignedTechnicianId,
          (activeAssignedJobs.get(row.assignedTechnicianId) ?? 0) + row._count._all
        );
      }
    }

    for (const row of delayedEstimatorJobs) {
      if (row.assignedEstimatorId) {
        delayedAssignedJobs.set(
          row.assignedEstimatorId,
          (delayedAssignedJobs.get(row.assignedEstimatorId) ?? 0) + row._count._all
        );
      }
    }

    for (const row of delayedTechnicianJobs) {
      if (row.assignedTechnicianId) {
        delayedAssignedJobs.set(
          row.assignedTechnicianId,
          (delayedAssignedJobs.get(row.assignedTechnicianId) ?? 0) + row._count._all
        );
      }
    }

    for (const row of overdueAssignedTasks) {
      if (row.assignedToUserId) {
        overdueTasksByUser.set(
          row.assignedToUserId,
          (overdueTasksByUser.get(row.assignedToUserId) ?? 0) + row._count._all
        );
      }
    }

    const mostLoadedUser =
      users
        .map((user) => ({
          fullName: user.fullName,
          activeAssignedJobs: activeAssignedJobs.get(user.id) ?? 0,
          delayedAssignedJobs: delayedAssignedJobs.get(user.id) ?? 0,
          overdueAssignedTasks: overdueTasksByUser.get(user.id) ?? 0,
        }))
        .sort(
          (left, right) =>
            right.delayedAssignedJobs - left.delayedAssignedJobs ||
            right.overdueAssignedTasks - left.overdueAssignedTasks ||
            right.activeAssignedJobs - left.activeAssignedJobs ||
            left.fullName.localeCompare(right.fullName)
        )[0] ?? null;

    const busiestStatus =
      jobsByStatus
        .map((row) => ({
          status: row.status,
          count: row._count._all,
        }))
        .sort((left, right) => right.count - left.count)[0] ?? null;

    const summary = buildDailySummary({
      generatedAt: now,
      delayedJobs,
      waitingPartsJobs,
      waitingApprovalJobs,
      overdueTasks,
      draftEstimates,
      busiestStatus,
      mostLoadedUser,
    });

    const storedSummary = await prismaClient.dailyManagerSummary.create({
      data: {
        headline: summary.headline,
        highlights: summary.highlights,
        recommendedActions: summary.recommendedActions,
        generatedAt: now,
      },
      select: {
        id: true,
      },
    });

    await prismaClient.$transaction(async (tx) => {
      await tx.jobRecord.update({
        where: { id: jobRecordId },
        data: {
          status: "completed",
          processedAt: now,
          result: {
            summaryId: storedSummary.id,
            source: payload.source,
            generatedAt: now.toISOString(),
          },
        },
      });

      await tx.activityLog.create({
        data: {
          action: "daily_summary.generated",
          entityType: "daily_manager_summary",
          entityId: storedSummary.id,
          metadata: {
            summaryId: storedSummary.id,
            source: payload.source,
            requestedById: payload.requestedById ?? null,
            generatedAt: now.toISOString(),
          },
        },
      });
    });

    logger.info("Generated daily manager summary.", {
      summaryId: storedSummary.id,
      source: payload.source,
      queueJobId,
      jobRecordId,
    });
  } catch (error) {
    const failureMessage =
      error instanceof Error ? error.message : "Daily manager summary generation failed.";

    await prismaClient.jobRecord.update({
      where: { id: jobRecordId },
      data: {
        status: "failed",
        failedReason: failureMessage,
        processedAt: new Date(),
      },
    });

    logger.error("Failed to generate daily manager summary.", {
      source: payload.source,
      queueJobId,
      jobRecordId,
    });

    throw error;
  }
}
