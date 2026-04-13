import type { JobPriority, Prisma, PrismaClient, Role, TaskStatus } from "@prisma/client";
import { HttpError } from "../../common/errors/http-error";

export const TASK_READ_ROLES: Role[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];
export const TASK_WRITE_ROLES: Role[] = ["owner", "manager", "front_desk", "estimator"];
export const TASK_STATUS_UPDATE_ROLES: Role[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];

export const taskSelect = {
  id: true,
  jobId: true,
  title: true,
  description: true,
  assignedToUserId: true,
  status: true,
  priority: true,
  dueDate: true,
  completedAt: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  job: {
    select: {
      id: true,
      jobNumber: true,
      status: true,
      assignedTechnicianId: true,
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
  createdBy: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} satisfies Prisma.TaskSelect;

export function buildTaskListWhere(input: {
  actor: { id: string; role: Role };
  overdueOnly?: boolean;
  assignedToMeOnly?: boolean;
  now?: Date;
}): Prisma.TaskWhereInput {
  const where: Prisma.TaskWhereInput = {};

  if (input.assignedToMeOnly || input.actor.role === "technician") {
    where.assignedToUserId = input.actor.id;
  }

  if (input.overdueOnly) {
    where.dueDate = { lt: input.now ?? new Date() };
    where.status = { not: "done" };
  }

  return where;
}

export async function assertTaskJobExists(prismaClient: Pick<PrismaClient, "job">, jobId: string) {
  const job = await prismaClient.job.findUnique({
    where: { id: jobId },
    select: { id: true, assignedTechnicianId: true },
  });

  if (!job) {
    throw new HttpError(404, "Job not found.");
  }

  return job;
}

export async function assertTaskAssignee(
  prismaClient: Pick<PrismaClient, "user">,
  assignedToUserId: string | null | undefined
) {
  if (assignedToUserId === undefined || assignedToUserId === null) {
    return null;
  }

  const user = await prismaClient.user.findUnique({
    where: { id: assignedToUserId },
    select: {
      id: true,
      fullName: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    throw new HttpError(404, "Assigned user not found.");
  }

  return user;
}

export function assertTaskStatusAccess(
  actor: { id: string; role: Role },
  task: { assignedToUserId: string | null }
) {
  if (actor.role !== "technician") {
    return;
  }

  if (task.assignedToUserId !== actor.id) {
    throw new HttpError(403, "You can only update tasks assigned to you.");
  }
}

export function resolveCompletedAt(nextStatus: TaskStatus, currentCompletedAt: Date | null) {
  if (nextStatus === "done") {
    return currentCompletedAt ?? new Date();
  }

  return null;
}

export function serializeTask(task: {
  id: string;
  jobId: string;
  title: string;
  description: string | null;
  assignedToUserId: string | null;
  status: TaskStatus;
  priority: JobPriority;
  dueDate: Date | null;
  completedAt: Date | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
  job: {
    id: string;
    jobNumber: string;
    status: string;
    customer: {
      id: string;
      firstName: string;
      lastName: string;
    };
  };
  assignedToUser: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
  createdBy: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
}) {
  return {
    id: task.id,
    jobId: task.jobId,
    title: task.title,
    description: task.description,
    assignedToUserId: task.assignedToUserId,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate?.toISOString() ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    createdById: task.createdById,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    job: {
      id: task.job.id,
      jobNumber: task.job.jobNumber,
      status: task.job.status,
      customer: {
        id: task.job.customer.id,
        fullName: `${task.job.customer.firstName} ${task.job.customer.lastName}`,
      },
    },
    assignedToUser: task.assignedToUser
      ? {
          id: task.assignedToUser.id,
          fullName: task.assignedToUser.fullName,
          role: task.assignedToUser.role,
        }
      : null,
    createdBy: task.createdBy
      ? {
          id: task.createdBy.id,
          fullName: task.createdBy.fullName,
          role: task.createdBy.role,
        }
      : null,
  };
}

export function buildTaskCreatedMetadata(input: {
  taskId: string;
  title: string;
  status: TaskStatus;
  priority: JobPriority;
  assignedToUserId?: string | null;
  dueDate?: Date | null;
}) {
  return {
    taskId: input.taskId,
    title: input.title,
    status: input.status,
    priority: input.priority,
    assignedToUserId: input.assignedToUserId ?? null,
    dueDate: input.dueDate?.toISOString() ?? null,
  };
}

export function buildTaskUpdatedMetadata(input: {
  taskId: string;
  changedFields: string[];
}) {
  return {
    taskId: input.taskId,
    changedFields: input.changedFields,
  };
}

export function buildTaskStatusChangedMetadata(input: {
  taskId: string;
  previousStatus: TaskStatus;
  nextStatus: TaskStatus;
}) {
  return {
    taskId: input.taskId,
    previousStatus: input.previousStatus,
    nextStatus: input.nextStatus,
  };
}
