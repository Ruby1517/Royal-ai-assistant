import type { JobLifecycleStatus, Prisma, PrismaClient, Role } from "@prisma/client";

export const MANAGER_DASHBOARD_ROLES: Role[] = ["owner", "manager"];
export const DASHBOARD_RECENT_WINDOW_DAYS = 7;
export const WAITING_APPROVAL_STALE_DAYS = 2;
export const WAITING_PARTS_STALE_DAYS = 3;
export const INACTIVE_JOB_RISK_DAYS = 5;
export const INACTIVITY_RISK_STATUSES: JobLifecycleStatus[] = [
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
];

export const DASHBOARD_JOB_STATUS_ORDER: JobLifecycleStatus[] = [
  "new_lead",
  "scheduled",
  "vehicle_arrived",
  "inspection_complete",
  "estimate_prepared",
  "waiting_approval",
  "waiting_parts",
  "in_repair",
  "paint",
  "reassembly",
  "quality_check",
  "ready_for_pickup",
  "closed",
];

const delayedJobSelect = {
  id: true,
  jobNumber: true,
  status: true,
  priority: true,
  etaDate: true,
  updatedAt: true,
  assignedEstimator: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
  assignedTechnician: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
  customer: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
    },
  },
  vehicle: {
    select: {
      id: true,
      year: true,
      make: true,
      model: true,
      plateNumber: true,
    },
  },
} satisfies Prisma.JobSelect;

const overdueTaskSelect = {
  id: true,
  title: true,
  status: true,
  priority: true,
  dueDate: true,
  job: {
    select: {
      id: true,
      jobNumber: true,
      status: true,
      customer: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
  assignedToUser: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} satisfies Prisma.TaskSelect;

type DashboardClockOptions = {
  now?: Date;
};

type DashboardRecentWindowOptions = DashboardClockOptions & {
  recentWindowDays?: number;
};

type DashboardListOptions = DashboardRecentWindowOptions & {
  page: number;
  pageSize: number;
};

export type DashboardKpiSummary = {
  recentWindowDays: number;
  generatedAt: string;
  kpis: {
    newLeads: number;
    activeJobs: number;
    delayedJobs: number;
    waitingApprovalJobs: number;
    waitingPartsJobs: number;
    overdueTasks: number;
    draftEstimates: number;
    approvedEstimates: number;
    outboundMessagesRecent: number;
  };
};

export type StoredDailyManagerSummary = {
  id: string;
  headline: string;
  highlights: string[];
  recommendedActions: string[];
  generatedAt: string;
  createdAt: string;
};

export const DAILY_MANAGER_SUMMARY_JOB_NAME = "generate_daily_manager_summary";

export function getDashboardDates(options: DashboardRecentWindowOptions = {}) {
  const now = options.now ?? new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const recentWindowDays = options.recentWindowDays ?? DASHBOARD_RECENT_WINDOW_DAYS;
  const recentWindowStart = new Date(now);
  recentWindowStart.setDate(recentWindowStart.getDate() - recentWindowDays);

  const waitingApprovalCutoff = new Date(now);
  waitingApprovalCutoff.setDate(waitingApprovalCutoff.getDate() - WAITING_APPROVAL_STALE_DAYS);

  const waitingPartsCutoff = new Date(now);
  waitingPartsCutoff.setDate(waitingPartsCutoff.getDate() - WAITING_PARTS_STALE_DAYS);

  const inactivityCutoff = new Date(now);
  inactivityCutoff.setDate(inactivityCutoff.getDate() - INACTIVE_JOB_RISK_DAYS);

  return {
    now,
    startOfToday,
    recentWindowDays,
    recentWindowStart,
    waitingApprovalCutoff,
    waitingPartsCutoff,
    inactivityCutoff,
  };
}

export function buildDelayedJobsWhere(options: DashboardClockOptions = {}): Prisma.JobWhereInput {
  const { startOfToday, waitingApprovalCutoff, waitingPartsCutoff, inactivityCutoff } =
    getDashboardDates(options);

  return {
    status: { not: "closed" },
    OR: [
      {
        etaDate: {
          not: null,
          lt: startOfToday,
        },
      },
      {
        status: "waiting_approval",
        updatedAt: {
          lt: waitingApprovalCutoff,
        },
      },
      {
        status: "waiting_parts",
        updatedAt: {
          lt: waitingPartsCutoff,
        },
      },
      {
        status: {
          in: INACTIVITY_RISK_STATUSES,
        },
        updatedAt: {
          lt: inactivityCutoff,
        },
      },
    ],
  };
}

export function buildDelayedJobReasons(
  job: {
    status: JobLifecycleStatus;
    etaDate: Date | null;
    updatedAt: Date;
  },
  options: DashboardClockOptions = {}
) {
  const { startOfToday, waitingApprovalCutoff, waitingPartsCutoff, inactivityCutoff } =
    getDashboardDates(options);
  const reasons: string[] = [];

  if (job.etaDate && job.etaDate < startOfToday && job.status !== "closed") {
    reasons.push("eta_passed");
  }

  if (job.status === "waiting_approval" && job.updatedAt < waitingApprovalCutoff) {
    reasons.push("waiting_approval_stale");
  }

  if (job.status === "waiting_parts" && job.updatedAt < waitingPartsCutoff) {
    reasons.push("waiting_parts_stale");
  }

  if (INACTIVITY_RISK_STATUSES.includes(job.status) && job.updatedAt < inactivityCutoff) {
    reasons.push("no_recent_activity");
  }

  return reasons;
}

export function normalizeJobsByStatus(
  rows: Array<{
    status: JobLifecycleStatus;
    _count: { _all: number };
  }>
) {
  const countByStatus = new Map(rows.map((row) => [row.status, row._count._all]));

  return DASHBOARD_JOB_STATUS_ORDER.map((status) => ({
    status,
    count: countByStatus.get(status) ?? 0,
  }));
}

export async function getManagerDashboardSummary(
  prismaClient: Pick<PrismaClient, "job" | "task" | "estimate" | "message">,
  options: DashboardRecentWindowOptions = {}
): Promise<DashboardKpiSummary> {
  const { now, recentWindowDays, recentWindowStart } = getDashboardDates(options);
  const delayedJobsWhere = buildDelayedJobsWhere({ now });

  const [
    newLeads,
    activeJobs,
    delayedJobs,
    waitingApprovalJobs,
    waitingPartsJobs,
    overdueTasks,
    draftEstimates,
    approvedEstimates,
    outboundMessagesRecent,
  ] = await Promise.all([
    prismaClient.job.count({
      where: {
        status: "new_lead",
        createdAt: {
          gte: recentWindowStart,
        },
      },
    }),
    prismaClient.job.count({
      where: {
        status: {
          not: "closed",
        },
      },
    }),
    prismaClient.job.count({
      where: delayedJobsWhere,
    }),
    prismaClient.job.count({
      where: {
        status: "waiting_approval",
      },
    }),
    prismaClient.job.count({
      where: {
        status: "waiting_parts",
      },
    }),
    prismaClient.task.count({
      where: {
        dueDate: {
          lt: now,
        },
        status: {
          not: "done",
        },
      },
    }),
    prismaClient.estimate.count({
      where: {
        status: "draft",
      },
    }),
    prismaClient.estimate.count({
      where: {
        status: "approved",
      },
    }),
    prismaClient.message.count({
      where: {
        direction: "outbound",
        createdAt: {
          gte: recentWindowStart,
        },
      },
    }),
  ]);

  return {
    recentWindowDays,
    generatedAt: now.toISOString(),
    kpis: {
      newLeads,
      activeJobs,
      delayedJobs,
      waitingApprovalJobs,
      waitingPartsJobs,
      overdueTasks,
      draftEstimates,
      approvedEstimates,
      outboundMessagesRecent,
    },
  };
}

export async function getJobsByStatusSummary(prismaClient: Pick<PrismaClient, "job">) {
  const rows = await prismaClient.job.groupBy({
    by: ["status"],
    _count: {
      _all: true,
    },
  });

  return {
    statuses: normalizeJobsByStatus(rows),
  };
}

export async function getDelayedJobs(
  prismaClient: Pick<PrismaClient, "job">,
  options: DashboardListOptions
) {
  const { page, pageSize, now } = options;
  const skip = (page - 1) * pageSize;
  const where = buildDelayedJobsWhere({ now });

  const [jobs, total] = await Promise.all([
    prismaClient.job.findMany({
      where,
      orderBy: [{ etaDate: "asc" }, { updatedAt: "asc" }],
      skip,
      take: pageSize,
      select: delayedJobSelect,
    }),
    prismaClient.job.count({ where }),
  ]);

  return {
    jobs: jobs
      .map((job) => ({
        id: job.id,
        jobNumber: job.jobNumber,
        status: job.status,
        priority: job.priority,
        etaDate: job.etaDate?.toISOString() ?? null,
        updatedAt: job.updatedAt.toISOString(),
        reasons: buildDelayedJobReasons(job, { now }),
        customer: {
          id: job.customer.id,
          fullName: `${job.customer.firstName} ${job.customer.lastName}`,
          phone: job.customer.phone,
        },
        vehicle: {
          id: job.vehicle.id,
          summary:
            [job.vehicle.year, job.vehicle.make, job.vehicle.model].filter(Boolean).join(" ") ||
            "Vehicle record",
          plateNumber: job.vehicle.plateNumber,
        },
        assignedEstimator: job.assignedEstimator
          ? {
              id: job.assignedEstimator.id,
              fullName: job.assignedEstimator.fullName,
              role: job.assignedEstimator.role,
            }
          : null,
        assignedTechnician: job.assignedTechnician
          ? {
              id: job.assignedTechnician.id,
              fullName: job.assignedTechnician.fullName,
              role: job.assignedTechnician.role,
            }
          : null,
      }))
      .filter((job) => job.reasons.length > 0),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function getOverdueTasks(
  prismaClient: Pick<PrismaClient, "task">,
  options: DashboardListOptions
) {
  const now = options.now ?? new Date();
  const skip = (options.page - 1) * options.pageSize;
  const where: Prisma.TaskWhereInput = {
    dueDate: {
      lt: now,
    },
    status: {
      not: "done",
    },
  };

  const [tasks, total] = await Promise.all([
    prismaClient.task.findMany({
      where,
      orderBy: [{ dueDate: "asc" }],
      skip,
      take: options.pageSize,
      select: overdueTaskSelect,
    }),
    prismaClient.task.count({ where }),
  ]);

  return {
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate?.toISOString() ?? null,
      job: {
        id: task.job.id,
        jobNumber: task.job.jobNumber,
        status: task.job.status,
        customerName: `${task.job.customer.firstName} ${task.job.customer.lastName}`,
      },
      assignedToUser: task.assignedToUser
        ? {
            id: task.assignedToUser.id,
            fullName: task.assignedToUser.fullName,
            role: task.assignedToUser.role,
          }
        : null,
    })),
    pagination: {
      page: options.page,
      pageSize: options.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / options.pageSize)),
    },
  };
}

export async function getEstimatesSummary(prismaClient: Pick<PrismaClient, "estimate">) {
  const rows = await prismaClient.estimate.groupBy({
    by: ["status"],
    _count: {
      _all: true,
    },
  });

  const countByStatus = new Map(rows.map((row) => [row.status, row._count._all]));

  return {
    draft: countByStatus.get("draft") ?? 0,
    approved: countByStatus.get("approved") ?? 0,
    superseded: countByStatus.get("superseded") ?? 0,
  };
}

export async function getMessagesSummary(
  prismaClient: Pick<PrismaClient, "message">,
  options: DashboardRecentWindowOptions = {}
) {
  const { recentWindowDays, recentWindowStart } = getDashboardDates(options);
  const rows = await prismaClient.message.groupBy({
    by: ["channel", "status"],
    where: {
      direction: "outbound",
      createdAt: {
        gte: recentWindowStart,
      },
    },
    _count: {
      _all: true,
    },
  });

  let outboundTotal = 0;
  let sms = 0;
  let email = 0;
  let failed = 0;

  for (const row of rows) {
    outboundTotal += row._count._all;

    if (row.channel === "sms") {
      sms += row._count._all;
    } else if (row.channel === "email") {
      email += row._count._all;
    }

    if (row.status === "failed") {
      failed += row._count._all;
    }
  }

  return {
    recentWindowDays,
    outboundTotal,
    sms,
    email,
    failed,
  };
}

export async function getWorkloadSummary(
  prismaClient: Pick<PrismaClient, "user" | "job" | "task">,
  options: DashboardClockOptions = {}
) {
  const users = await prismaClient.user.findMany({
    where: {
      isActive: true,
      role: {
        in: ["owner", "manager", "estimator", "technician"],
      },
    },
    orderBy: [{ fullName: "asc" }],
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  });

  const delayedWhere = buildDelayedJobsWhere(options);
  const now = options.now ?? new Date();

  const [
    assignedEstimatorJobs,
    assignedTechnicianJobs,
    delayedEstimatorJobs,
    delayedTechnicianJobs,
    overdueTasks,
  ] = await Promise.all([
    prismaClient.job.groupBy({
      by: ["assignedEstimatorId"],
      where: {
        status: {
          not: "closed",
        },
        assignedEstimatorId: {
          not: null,
        },
      },
      _count: {
        _all: true,
      },
    }),
    prismaClient.job.groupBy({
      by: ["assignedTechnicianId"],
      where: {
        status: {
          not: "closed",
        },
        assignedTechnicianId: {
          not: null,
        },
      },
      _count: {
        _all: true,
      },
    }),
    prismaClient.job.groupBy({
      by: ["assignedEstimatorId"],
      where: {
        ...delayedWhere,
        assignedEstimatorId: {
          not: null,
        },
      },
      _count: {
        _all: true,
      },
    }),
    prismaClient.job.groupBy({
      by: ["assignedTechnicianId"],
      where: {
        ...delayedWhere,
        assignedTechnicianId: {
          not: null,
        },
      },
      _count: {
        _all: true,
      },
    }),
    prismaClient.task.groupBy({
      by: ["assignedToUserId"],
      where: {
        dueDate: {
          lt: now,
        },
        status: {
          not: "done",
        },
        assignedToUserId: {
          not: null,
        },
      },
      _count: {
        _all: true,
      },
    }),
  ]);

  const activeAssignedJobs = new Map<string, number>();
  const delayedAssignedJobs = new Map<string, number>();
  const overdueAssignedTasks = new Map<string, number>();

  for (const row of assignedEstimatorJobs) {
    const userId = row.assignedEstimatorId;
    if (!userId) {
      continue;
    }

    activeAssignedJobs.set(userId, (activeAssignedJobs.get(userId) ?? 0) + row._count._all);
  }

  for (const row of assignedTechnicianJobs) {
    const userId = row.assignedTechnicianId;
    if (!userId) {
      continue;
    }

    activeAssignedJobs.set(userId, (activeAssignedJobs.get(userId) ?? 0) + row._count._all);
  }

  for (const row of delayedEstimatorJobs) {
    const userId = row.assignedEstimatorId;

    if (!userId) {
      continue;
    }

    delayedAssignedJobs.set(userId, (delayedAssignedJobs.get(userId) ?? 0) + row._count._all);
  }

  for (const row of delayedTechnicianJobs) {
    const userId = row.assignedTechnicianId;

    if (!userId) {
      continue;
    }

    delayedAssignedJobs.set(userId, (delayedAssignedJobs.get(userId) ?? 0) + row._count._all);
  }

  for (const row of overdueTasks) {
    if (!row.assignedToUserId) {
      continue;
    }

    overdueAssignedTasks.set(
      row.assignedToUserId,
      (overdueAssignedTasks.get(row.assignedToUserId) ?? 0) + row._count._all
    );
  }

  return {
    users: users
      .map((user) => ({
        userId: user.id,
        fullName: user.fullName,
        role: user.role,
        activeAssignedJobs: activeAssignedJobs.get(user.id) ?? 0,
        overdueAssignedTasks: overdueAssignedTasks.get(user.id) ?? 0,
        delayedAssignedJobs: delayedAssignedJobs.get(user.id) ?? 0,
      }))
      .sort(
        (left, right) =>
          right.delayedAssignedJobs - left.delayedAssignedJobs ||
          right.overdueAssignedTasks - left.overdueAssignedTasks ||
          right.activeAssignedJobs - left.activeAssignedJobs ||
          left.fullName.localeCompare(right.fullName)
      ),
  };
}

export function buildDailySummary(input: {
  summary: DashboardKpiSummary;
  delayedJobs: { jobs: Array<{ jobNumber: string; reasons: string[] }> };
  overdueTasks: { tasks: Array<{ title: string }> };
  jobsByStatus: { statuses: Array<{ status: JobLifecycleStatus; count: number }> };
  workload: {
    users: Array<{
      fullName: string;
      delayedAssignedJobs: number;
      overdueAssignedTasks: number;
      activeAssignedJobs: number;
    }>;
  };
}) {
  const delayedCount = input.summary.kpis.delayedJobs;
  const overdueTaskCount = input.summary.kpis.overdueTasks;
  const waitingPartsCount = input.summary.kpis.waitingPartsJobs;
  const waitingApprovalCount = input.summary.kpis.waitingApprovalJobs;
  const draftEstimateCount = input.summary.kpis.draftEstimates;
  const mostLoadedUser = input.workload.users[0];
  const busiestStatus = [...input.jobsByStatus.statuses].sort(
    (left, right) => right.count - left.count
  )[0];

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
    busiestStatus && busiestStatus.count > 0
      ? `The busiest status is ${busiestStatus.status.replaceAll("_", " ")} with ${busiestStatus.count} job${busiestStatus.count === 1 ? "" : "s"}.`
      : null,
  ].filter((item): item is string => Boolean(item));

  const recommendedActions = [
    delayedCount > 0 ? "Review delayed jobs and confirm updated ETA dates." : null,
    waitingApprovalCount > 0 ? "Follow up on approvals that are holding the queue." : null,
    waitingPartsCount > 0 ? "Check parts orders and contact customers affected by delays." : null,
    overdueTaskCount > 0 ? "Reassign or unblock overdue tasks before end of day." : null,
    mostLoadedUser &&
    (mostLoadedUser.delayedAssignedJobs > 0 || mostLoadedUser.overdueAssignedTasks > 0)
      ? `Check workload for ${mostLoadedUser.fullName} and rebalance if needed.`
      : null,
  ].filter((item): item is string => Boolean(item));

  return {
    generatedAt: input.summary.generatedAt,
    headline,
    highlights: highlights.length ? highlights : ["No major risks are flagged right now."],
    recommendedActions: recommendedActions.length
      ? recommendedActions
      : ["Keep active jobs moving and monitor new leads for follow-up."],
  };
}

export async function buildOperationalDailySummary(
  prismaClient: Pick<PrismaClient, "job" | "task" | "estimate" | "message" | "user">,
  options: DashboardRecentWindowOptions & DashboardListOptions
) {
  const [summary, delayedJobs, overdueTasks, jobsByStatus, workload] = await Promise.all([
    getManagerDashboardSummary(prismaClient, {
      recentWindowDays: options.recentWindowDays,
      now: options.now,
    }),
    getDelayedJobs(prismaClient, options),
    getOverdueTasks(prismaClient, options),
    getJobsByStatusSummary(prismaClient),
    getWorkloadSummary(prismaClient, {
      now: options.now,
    }),
  ]);

  return buildDailySummary({
    summary,
    delayedJobs,
    overdueTasks,
    jobsByStatus,
    workload,
  });
}

export function serializeStoredDailyManagerSummary(summary: {
  id: string;
  headline: string;
  highlights: Prisma.JsonValue;
  recommendedActions: Prisma.JsonValue;
  generatedAt: Date;
  createdAt: Date;
}): StoredDailyManagerSummary {
  return {
    id: summary.id,
    headline: summary.headline,
    highlights: Array.isArray(summary.highlights) ? summary.highlights.map(String) : [],
    recommendedActions: Array.isArray(summary.recommendedActions)
      ? summary.recommendedActions.map(String)
      : [],
    generatedAt: summary.generatedAt.toISOString(),
    createdAt: summary.createdAt.toISOString(),
  };
}

export function buildQueuedDailySummaryJobPayload(input: {
  requestedById?: string | null;
  source: "manual" | "scheduled";
}) {
  return {
    requestedById: input.requestedById ?? null,
    source: input.source,
    requestedAt: new Date().toISOString(),
  };
}
