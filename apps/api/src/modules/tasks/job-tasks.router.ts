import type { PrismaClient, Role } from "@prisma/client";
import { type RequestHandler, Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { jobIdParamsSchema } from "../jobs/job.schemas";
import { assertJobReadAccess } from "../jobs/jobs.service";
import { createTaskSchema } from "./task.schemas";
import {
  TASK_READ_ROLES,
  TASK_WRITE_ROLES,
  assertTaskAssignee,
  assertTaskJobExists,
  buildTaskCreatedMetadata,
  serializeTask,
  taskSelect,
} from "./tasks.service";

type JobTasksRouterDependencies = {
  prismaClient?: PrismaClient;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
};

export function createJobTasksRouter(dependencies: JobTasksRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const router = Router({ mergeParams: true });

  router.use(authMiddleware);

  router.get(
    "/",
    roleGuard(...TASK_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id: jobId } = jobIdParamsSchema.parse(request.params);
      const job = await prismaClient.job.findUnique({
        where: { id: jobId },
        select: {
          id: true,
          assignedTechnicianId: true,
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      assertJobReadAccess(actor, job);

      const tasks = await prismaClient.task.findMany({
        where: { jobId },
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        select: taskSelect,
      });

      response.json({
        tasks: tasks.map(serializeTask),
      });
    })
  );

  router.post(
    "/",
    roleGuard(...TASK_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id: jobId } = jobIdParamsSchema.parse(request.params);
      const input = createTaskSchema.parse(request.body);
      await assertTaskJobExists(prismaClient, jobId);
      await assertTaskAssignee(prismaClient, input.assignedToUserId);

      const task = await prismaClient.task.create({
        data: {
          jobId,
          title: input.title.trim(),
          description: input.description ?? null,
          assignedToUserId: input.assignedToUserId ?? null,
          status: input.status,
          priority: input.priority,
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          completedAt: input.status === "done" ? new Date() : null,
          createdById: actor.id,
        },
        select: taskSelect,
      });

      await prismaClient.activityLog.create({
        data: {
          jobId,
          userId: actor.id,
          action: "task.created",
          entityType: "task",
          entityId: task.id,
          metadata: buildTaskCreatedMetadata({
            taskId: task.id,
            title: task.title,
            status: task.status,
            priority: task.priority,
            assignedToUserId: task.assignedToUserId,
            dueDate: task.dueDate,
          }),
        },
      });

      response.status(201).json({
        task: serializeTask(task),
      });
    })
  );

  return router;
}
