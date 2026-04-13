import express, { Router } from "express";
import twilio from "twilio";
import { HttpError } from "../../common/errors/http-error";
import { logger } from "../../common/logger/logger";
import { asyncHandler } from "../../common/middleware/async-handler";
import { env } from "../../config/env";
import { prisma } from "../../db/prisma";
import { sendgridEventBatchSchema, twilioStatusCallbackSchema } from "../messages/message.schemas";
import {
  buildMessageDeliveredMetadata,
  normalizeSendgridEventStatus,
  normalizeTwilioMessageStatus,
  shouldApplyMessageStatusTransition,
} from "../messages/messages.service";

export const webhooksRouter = Router();

webhooksRouter.post(
  "/twilio",
  express.urlencoded({ extended: false }),
  asyncHandler(async (request, response) => {
    assertValidTwilioWebhookRequest(request);
    const payload = twilioStatusCallbackSchema.parse(request.body);
    const nextStatus = normalizeTwilioMessageStatus(payload.MessageStatus);

    if (!nextStatus) {
      response.status(204).send();
      return;
    }

    const message = await prisma.message.findFirst({
      where: {
        channel: "sms",
        providerMessageId: payload.MessageSid,
      },
      select: {
        id: true,
        jobId: true,
        status: true,
      },
    });

    if (!message || !shouldApplyMessageStatusTransition(message.status, nextStatus)) {
      response.status(204).send();
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.message.update({
        where: { id: message.id },
        data: {
          status: nextStatus,
        },
      });

      if (message.jobId) {
        await tx.activityLog.create({
          data: {
            jobId: message.jobId,
            action: "message.delivered",
            entityType: "message",
            entityId: message.id,
            metadata: buildMessageDeliveredMetadata({
              messageId: message.id,
              providerMessageId: payload.MessageSid,
              status: nextStatus,
            }),
          },
        });
      }
    });

    logger.info("Processed Twilio message status callback.", {
      messageId: message.id,
      jobId: message.jobId,
      status: nextStatus,
      provider: "twilio",
    });

    response.status(204).send();
  })
);

webhooksRouter.post(
  "/email",
  asyncHandler(async (request, response) => {
    const events = sendgridEventBatchSchema.parse(request.body);

    for (const event of events) {
      if (!event.sg_message_id) {
        continue;
      }

      const nextStatus = normalizeSendgridEventStatus(event.event);

      if (!nextStatus) {
        continue;
      }

      const providerMessageId = event.sg_message_id.split(".")[0]?.trim() ?? event.sg_message_id;
      const message = await prisma.message.findFirst({
        where: {
          channel: "email",
          providerMessageId,
        },
        select: {
          id: true,
          jobId: true,
          status: true,
        },
      });

      if (!message || !shouldApplyMessageStatusTransition(message.status, nextStatus)) {
        continue;
      }

      await prisma.$transaction(async (tx) => {
        await tx.message.update({
          where: { id: message.id },
          data: {
            status: nextStatus,
          },
        });

        if (message.jobId) {
          await tx.activityLog.create({
            data: {
              jobId: message.jobId,
              action: "message.delivered",
              entityType: "message",
              entityId: message.id,
              metadata: buildMessageDeliveredMetadata({
                messageId: message.id,
                providerMessageId,
                status: nextStatus,
              }),
            },
          });
        }
      });

      logger.info("Processed SendGrid message status callback.", {
        messageId: message.id,
        jobId: message.jobId,
        status: nextStatus,
        provider: "sendgrid",
      });
    }

    response.status(204).send();
  })
);

webhooksRouter.get("/", (_request, response) => {
  response.json({
    message: "Messaging webhooks are active.",
    endpoints: ["/api/webhooks/twilio", "/api/webhooks/email"],
  });
});

function assertValidTwilioWebhookRequest(request: express.Request) {
  if (!env.TWILIO_WEBHOOK_VALIDATE_SIGNATURES) {
    return;
  }

  const signature = request.get("x-twilio-signature");

  if (!signature) {
    throw new HttpError(403, "Invalid webhook signature.");
  }

  const requestUrl = `${env.API_BASE_URL.replace(/\/$/, "")}${request.originalUrl}`;
  const isValid = twilio.validateRequest(
    env.TWILIO_AUTH_TOKEN,
    signature,
    requestUrl,
    request.body as Record<string, string>
  );

  if (!isValid) {
    throw new HttpError(403, "Invalid webhook signature.");
  }
}
