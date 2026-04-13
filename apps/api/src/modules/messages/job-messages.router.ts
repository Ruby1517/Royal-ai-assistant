import type { PrismaClient, Role } from "@prisma/client";
import type { RequestHandler } from "express";
import { Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { notificationQueue } from "../../services/queue/queues";
import {
  jobMessageParamsSchema,
  sendEmailMessageSchema,
  sendSmsMessageSchema,
} from "./message.schemas";
import {
  MESSAGE_JOB_NAMES,
  MESSAGE_READ_ROLES,
  MESSAGE_SEND_ROLES,
  assertCustomerHasEmailDestination,
  assertCustomerHasSmsDestination,
  assertEmailConfigured,
  assertMessageJobAccess,
  assertSmsConfigured,
  buildMessageQueuedMetadata,
  buildQueuedMessageJobPayload,
  logMessageEvent,
  markMessageQueueingFailed,
  messageQueueJobRecordSelect,
  messageSelect,
  serializeMessage,
  serializeQueueJob,
} from "./messages.service";

type JobMessagesRouterDependencies = {
  prismaClient?: PrismaClient;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
  queueService?: Pick<typeof notificationQueue, "add">;
};

export function createJobMessagesRouter(dependencies: JobMessagesRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const queueService = dependencies.queueService ?? notificationQueue;
  const router = Router({ mergeParams: true });

  router.use(authMiddleware);

  router.get(
    "/",
    roleGuard(...MESSAGE_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id: jobId } = jobMessageParamsSchema.parse(request.params);
      await assertMessageJobAccess(prismaClient, {
        jobId,
        actorRole: actor.role,
        actorUserId: actor.id,
      });

      const messages = await prismaClient.message.findMany({
        where: { jobId },
        orderBy: [{ createdAt: "desc" }],
        select: messageSelect,
      });

      response.json({
        messages: messages.map(serializeMessage),
      });
    })
  );

  router.post(
    "/sms",
    roleGuard(...MESSAGE_SEND_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      assertSmsConfigured();

      const { id: jobId } = jobMessageParamsSchema.parse(request.params);
      const input = sendSmsMessageSchema.parse(request.body);
      const job = await prismaClient.job.findUnique({
        where: { id: jobId },
        select: {
          id: true,
          customerId: true,
          customer: {
            select: {
              id: true,
              phone: true,
            },
          },
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      await assertMessageJobAccess(prismaClient, {
        jobId,
        actorRole: actor.role,
        actorUserId: actor.id,
      });
      assertCustomerHasSmsDestination(job.customer.phone);

      const { message, jobRecord } = await prismaClient.$transaction(async (tx) => {
        const queuedMessage = await tx.message.create({
          data: {
            jobId,
            customerId: job.customerId,
            channel: "sms",
            direction: "outbound",
            body: input.body.trim(),
            status: "queued",
            sentByUserId: actor.id,
          },
          select: messageSelect,
        });

        const queueJobRecord = await tx.jobRecord.create({
          data: {
            queue: "notifications",
            jobName: MESSAGE_JOB_NAMES.sms,
            payload: buildQueuedMessageJobPayload({
              messageId: queuedMessage.id,
              channel: "sms",
              requestedById: actor.id,
            }),
          },
          select: messageQueueJobRecordSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId,
            userId: actor.id,
            action: "message.queued",
            entityType: "message",
            entityId: queuedMessage.id,
            metadata: buildMessageQueuedMetadata({
              messageId: queuedMessage.id,
              channel: "sms",
              status: queuedMessage.status,
            }),
          },
        });

        return {
          message: queuedMessage,
          jobRecord: queueJobRecord,
        };
      });

      try {
        await queueService.add(
          MESSAGE_JOB_NAMES.sms,
          {
            messageId: message.id,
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
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "The SMS delivery job could not be queued.";

        await markMessageQueueingFailed(prismaClient, {
          messageId: message.id,
          jobRecordId: jobRecord.id,
          jobId,
          userId: actor.id,
          channel: "sms",
          errorMessage,
        });

        throw new HttpError(503, "The SMS delivery job could not be queued.");
      }

      logMessageEvent("Queued outbound SMS message.", {
        jobId,
        customerId: message.customerId,
        messageId: message.id,
        queueJobId: jobRecord.id,
        actorId: actor.id,
        channel: "sms",
      });

      response.status(202).json({
        queued: true,
        message: serializeMessage(message),
        latestQueueJob: serializeQueueJob(jobRecord),
      });
    })
  );

  router.post(
    "/email",
    roleGuard(...MESSAGE_SEND_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      assertEmailConfigured();

      const { id: jobId } = jobMessageParamsSchema.parse(request.params);
      const input = sendEmailMessageSchema.parse(request.body);
      const job = await prismaClient.job.findUnique({
        where: { id: jobId },
        select: {
          id: true,
          customerId: true,
          customer: {
            select: {
              id: true,
              email: true,
            },
          },
        },
      });

      if (!job) {
        throw new HttpError(404, "Job not found.");
      }

      await assertMessageJobAccess(prismaClient, {
        jobId,
        actorRole: actor.role,
        actorUserId: actor.id,
      });
      assertCustomerHasEmailDestination(job.customer.email);

      const { message, jobRecord } = await prismaClient.$transaction(async (tx) => {
        const queuedMessage = await tx.message.create({
          data: {
            jobId,
            customerId: job.customerId,
            channel: "email",
            direction: "outbound",
            subject: input.subject.trim(),
            body: input.body.trim(),
            status: "queued",
            sentByUserId: actor.id,
          },
          select: messageSelect,
        });

        const queueJobRecord = await tx.jobRecord.create({
          data: {
            queue: "notifications",
            jobName: MESSAGE_JOB_NAMES.email,
            payload: buildQueuedMessageJobPayload({
              messageId: queuedMessage.id,
              channel: "email",
              requestedById: actor.id,
            }),
          },
          select: messageQueueJobRecordSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId,
            userId: actor.id,
            action: "message.queued",
            entityType: "message",
            entityId: queuedMessage.id,
            metadata: buildMessageQueuedMetadata({
              messageId: queuedMessage.id,
              channel: "email",
              status: queuedMessage.status,
            }),
          },
        });

        return {
          message: queuedMessage,
          jobRecord: queueJobRecord,
        };
      });

      try {
        await queueService.add(
          MESSAGE_JOB_NAMES.email,
          {
            messageId: message.id,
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
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "The email delivery job could not be queued.";

        await markMessageQueueingFailed(prismaClient, {
          messageId: message.id,
          jobRecordId: jobRecord.id,
          jobId,
          userId: actor.id,
          channel: "email",
          errorMessage,
        });

        throw new HttpError(503, "The email delivery job could not be queued.");
      }

      logMessageEvent("Queued outbound email message.", {
        jobId,
        customerId: message.customerId,
        messageId: message.id,
        queueJobId: jobRecord.id,
        actorId: actor.id,
        channel: "email",
      });

      response.status(202).json({
        queued: true,
        message: serializeMessage(message),
        latestQueueJob: serializeQueueJob(jobRecord),
      });
    })
  );

  return router;
}
