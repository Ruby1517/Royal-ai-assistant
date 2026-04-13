import type { PrismaClient, Role } from "@prisma/client";
import type { RequestHandler } from "express";
import { Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { notificationQueue } from "../../services/queue/queues";
import { messageIdParamsSchema } from "./message.schemas";
import {
  MESSAGE_JOB_NAMES,
  MESSAGE_SEND_ROLES,
  assertEmailConfigured,
  assertMessageJobAccess,
  assertMessageRetryable,
  assertSmsConfigured,
  buildMessageQueuedMetadata,
  buildMessageRetriedMetadata,
  buildQueuedMessageJobPayload,
  logMessageEvent,
  markMessageQueueingFailed,
  messageDetailSelect,
  messageQueueJobRecordSelect,
  serializeMessage,
  serializeQueueJob,
} from "./messages.service";

type MessagesRouterDependencies = {
  prismaClient?: PrismaClient;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
  queueService?: Pick<typeof notificationQueue, "add">;
};

export function createMessagesRouter(dependencies: MessagesRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const queueService = dependencies.queueService ?? notificationQueue;
  const router = Router();

  router.use(authMiddleware);

  router.post(
    "/:id/retry",
    roleGuard(...MESSAGE_SEND_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = messageIdParamsSchema.parse(request.params);
      const existingMessage = await prismaClient.message.findUnique({
        where: { id },
        select: messageDetailSelect,
      });

      if (!existingMessage) {
        throw new HttpError(404, "Message not found.");
      }

      if (!existingMessage.jobId) {
        throw new HttpError(400, "Only job-linked messages can be retried.");
      }

      await assertMessageJobAccess(prismaClient, {
        jobId: existingMessage.jobId,
        actorRole: actor.role,
        actorUserId: actor.id,
      });
      assertMessageRetryable(existingMessage.status, existingMessage.direction);

      if (existingMessage.channel === "sms") {
        assertSmsConfigured();
      } else {
        assertEmailConfigured();
      }

      const { message, jobRecord } = await prismaClient.$transaction(async (tx) => {
        const retriedMessage = await tx.message.create({
          data: {
            jobId: existingMessage.jobId,
            customerId: existingMessage.customerId,
            channel: existingMessage.channel,
            direction: "outbound",
            subject: existingMessage.subject,
            body: existingMessage.body,
            status: "queued",
            sentByUserId: actor.id,
            sentByAgent: existingMessage.sentByAgent,
          },
          select: messageDetailSelect,
        });

        const queueJobRecord = await tx.jobRecord.create({
          data: {
            queue: "notifications",
            jobName:
              existingMessage.channel === "sms" ? MESSAGE_JOB_NAMES.sms : MESSAGE_JOB_NAMES.email,
            payload: buildQueuedMessageJobPayload({
              messageId: retriedMessage.id,
              channel: existingMessage.channel,
              requestedById: actor.id,
              originalMessageId: existingMessage.id,
            }),
          },
          select: messageQueueJobRecordSelect,
        });

        await tx.activityLog.createMany({
          data: [
            {
              jobId: existingMessage.jobId,
              userId: actor.id,
              action: "message.retried",
              entityType: "message",
              entityId: retriedMessage.id,
              metadata: buildMessageRetriedMetadata({
                originalMessageId: existingMessage.id,
                retriedMessageId: retriedMessage.id,
                channel: existingMessage.channel,
              }),
            },
            {
              jobId: existingMessage.jobId,
              userId: actor.id,
              action: "message.queued",
              entityType: "message",
              entityId: retriedMessage.id,
              metadata: buildMessageQueuedMetadata({
                messageId: retriedMessage.id,
                channel: existingMessage.channel,
                status: retriedMessage.status,
              }),
            },
          ],
        });

        return {
          message: retriedMessage,
          jobRecord: queueJobRecord,
        };
      });

      try {
        await queueService.add(
          message.channel === "sms" ? MESSAGE_JOB_NAMES.sms : MESSAGE_JOB_NAMES.email,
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
          error instanceof Error
            ? error.message
            : "The outbound message retry could not be queued.";

        await markMessageQueueingFailed(prismaClient, {
          messageId: message.id,
          jobRecordId: jobRecord.id,
          jobId: message.jobId ?? existingMessage.jobId,
          userId: actor.id,
          channel: message.channel,
          errorMessage,
        });

        throw new HttpError(503, "The outbound message retry could not be queued.");
      }

      logMessageEvent("Queued outbound message retry.", {
        jobId: message.jobId,
        customerId: message.customerId,
        messageId: message.id,
        queueJobId: jobRecord.id,
        actorId: actor.id,
        channel: message.channel,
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

export const messagesRouter = createMessagesRouter();
