import type { PrismaClient, Role, TaskStatus } from "@prisma/client";
import { type RequestHandler, Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { assertJobReadAccess } from "../jobs/jobs.service";
import {
  taskIdParamsSchema,
  taskListQuerySchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from "./task.schemas";
import {
  TASK_READ_ROLES,
  TASK_STATUS_UPDATE_ROLES,
  TASK_WRITE_ROLES,
  assertTaskAssignee,
  assertTaskStatusAccess,
  buildTaskListWhere,
  buildTaskStatusChangedMetadata,
  buildTaskUpdatedMetadata,
  resolveCompletedAt,
  serializeTask,
  taskSelect,
} from "./tasks.service";

type TasksRouterDependencies = {
  prismaClient?: PrismaClient;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
};

function getChangedFields(input: {
  title?: string;
  description?: string | null;
  assignedToUserId?: string | null;
  priority?: string;
  dueDate?: string | null;
}) {
  return Object.keys(input);
}

export function createTasksRouter(dependencies: TasksRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/options",
    roleGuard(...TASK_WRITE_ROLES),
    asyncHandler(async (_request, response) => {
      const users = await prismaClient.user.findMany({
        where: {
          isActive: true,
        },
        orderBy: [{ fullName: "asc" }],
        select: {
          id: true,
          fullName: true,
          role: true,
        },
      });

      response.json({ users });
    })
  );

  router.get(
    "/assigned/me",
    roleGuard(...TASK_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const query = taskListQuerySchema.parse(request.query);
      const where = buildTaskListWhere({
        actor,
        assignedToMeOnly: true,
        now: new Date(),
      });
      const skip = (query.page - 1) * query.pageSize;

      const [tasks, total] = await Promise.all([
        prismaClient.task.findMany({
          where,
          skip,
          take: query.pageSize,
          orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
          select: taskSelect,
        }),
        prismaClient.task.count({ where }),
      ]);

      response.json({
        tasks: tasks.map(serializeTask),
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      });
    })
  );

  router.get(
    "/overdue",
    roleGuard(...TASK_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const query = taskListQuerySchema.parse(request.query);
      const where = buildTaskListWhere({
        actor,
        overdueOnly: true,
        now: new Date(),
      });
      const skip = (query.page - 1) * query.pageSize;

      const [tasks, total] = await Promise.all([
        prismaClient.task.findMany({
          where,
          skip,
          take: query.pageSize,
          orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
          select: taskSelect,
        }),
        prismaClient.task.count({ where }),
      ]);

      response.json({
        tasks: tasks.map(serializeTask),
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      });
    })
  );

  router.patch(
    "/:id",
    roleGuard(...TASK_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = taskIdParamsSchema.parse(request.params);
      const input = updateTaskSchema.parse(request.body);
      await assertTaskAssignee(prismaClient, input.assignedToUserId);

      const existingTask = await prismaClient.task.findUnique({
        where: { id },
        select: {
          id: true,
          jobId: true,
          job: {
            select: {
              assignedTechnicianId: true,
            },
          },
        },
      });

      if (!existingTask) {
        throw new HttpError(404, "Task not found.");
      }

      assertJobReadAccess(actor, existingTask.job);

      const task = await prismaClient.task.update({
        where: { id },
        data: {
          title: input.title?.trim(),
          description: input.description === undefined ? undefined : (input.description ?? null),
          assignedToUserId:
            input.assignedToUserId === undefined ? undefined : (input.assignedToUserId ?? null),
          priority: input.priority,
          dueDate:
            input.dueDate === undefined
              ? undefined
              : input.dueDate
                ? new Date(input.dueDate)
                : null,
        },
        select: taskSelect,
      });

      await prismaClient.activityLog.create({
        data: {
          jobId: task.jobId,
          userId: actor.id,
          action: "task.updated",
          entityType: "task",
          entityId: task.id,
          metadata: buildTaskUpdatedMetadata({
            taskId: task.id,
            changedFields: getChangedFields(input),
          }),
        },
      });

      response.json({
        task: serializeTask(task),
      });
    })
  );

  router.patch(
    "/:id/status",
    roleGuard(...TASK_STATUS_UPDATE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = taskIdParamsSchema.parse(request.params);
      const input = updateTaskStatusSchema.parse(request.body);

      const existingTask = await prismaClient.task.findUnique({
        where: { id },
        select: {
          id: true,
          jobId: true,
          assignedToUserId: true,
          status: true,
          completedAt: true,
          job: {
            select: {
              assignedTechnicianId: true,
            },
          },
        },
      });

      if (!existingTask) {
        throw new HttpError(404, "Task not found.");
      }

      assertJobReadAccess(actor, existingTask.job);
      assertTaskStatusAccess(actor, existingTask);

      if (existingTask.status === input.status) {
        const task = await prismaClient.task.findUnique({
          where: { id },
          select: taskSelect,
        });

        if (!task) {
          throw new HttpError(404, "Task not found.");
        }

        response.json({
          task: serializeTask(task),
        });
        return;
      }

      const nextCompletedAt = resolveCompletedAt(
        input.status as TaskStatus,
        existingTask.completedAt
      );

      const task = await prismaClient.task.update({
        where: { id },
        data: {
          status: input.status,
          completedAt: nextCompletedAt,
        },
        select: taskSelect,
      });

      await prismaClient.activityLog.create({
        data: {
          jobId: task.jobId,
          userId: actor.id,
          action: input.status === "done" ? "task.completed" : "task.status_changed",
          entityType: "task",
          entityId: task.id,
          metadata: buildTaskStatusChangedMetadata({
            taskId: task.id,
            previousStatus: existingTask.status,
            nextStatus: task.status,
          }),
        },
      });

      response.json({
        task: serializeTask(task),
      });
    })
  );

  return router;
}

export const tasksRouter = createTasksRouter();
