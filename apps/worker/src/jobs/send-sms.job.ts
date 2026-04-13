import { prisma } from "../prisma";
import { logger } from "../services/logger/logger";
import { sendSms } from "../services/twilio/send-sms";

export type SendSmsJobPayload = {
  messageId: string;
};

type RunSendSmsJobDependencies = {
  prismaClient?: typeof prisma;
  sendSmsProvider?: typeof sendSms;
};

export async function runSendSmsJob(
  jobId: string,
  payload: SendSmsJobPayload,
  dependencies: RunSendSmsJobDependencies = {}
) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const sendSmsProvider = dependencies.sendSmsProvider ?? sendSms;

  await prismaClient.jobRecord.update({
    where: { id: jobId },
    data: { status: "processing" },
  });

  const message = await prismaClient.message.findUnique({
    where: { id: payload.messageId },
    select: {
      id: true,
      jobId: true,
      status: true,
      providerMessageId: true,
      customer: {
        select: {
          phone: true,
        },
      },
      body: true,
    },
  });

  if (message?.status === "sent" || message?.status === "delivered") {
    await prismaClient.jobRecord.update({
      where: { id: jobId },
      data: {
        status: "completed",
        processedAt: new Date(),
        result: {
          ok: true,
          channel: "sms",
          messageId: message.id,
          providerMessageId: message.providerMessageId,
          skipped: "already_sent",
        },
      },
    });

    return;
  }

  if (!message || !message.customer?.phone?.trim()) {
    const error = new Error("The SMS message could not be resolved to a customer phone number.");

    await prismaClient.$transaction(async (tx) => {
      if (message) {
        await tx.message.update({
          where: { id: payload.messageId },
          data: {
            status: "failed",
          },
        });
      }

      await tx.jobRecord.update({
        where: { id: jobId },
        data: {
          status: "failed",
          failedReason: error.message,
          processedAt: new Date(),
        },
      });

      if (message?.jobId) {
        await tx.activityLog.create({
          data: {
            jobId: message.jobId,
            action: "message.failed",
            entityType: "message",
            entityId: payload.messageId,
            metadata: {
              messageId: payload.messageId,
              channel: "sms",
              errorMessage: error.message,
            },
          },
        });
      }
    });

    throw error;
  }

  await prismaClient.message.update({
    where: { id: message.id },
    data: { status: "processing" },
  });

  try {
    const result = await sendSmsProvider({
      to: message.customer.phone,
      body: message.body,
    });
    const sentAt = new Date();

    await prismaClient.$transaction(async (tx) => {
      await tx.message.update({
        where: { id: message.id },
        data: {
          status: "sent",
          providerMessageId: result.providerMessageId,
          sentAt,
        },
      });

      await tx.jobRecord.update({
        where: { id: jobId },
        data: {
          status: "completed",
          processedAt: sentAt,
          result: {
            ok: true,
            channel: "sms",
            messageId: message.id,
            providerMessageId: result.providerMessageId,
          },
        },
      });

      if (message.jobId) {
        await tx.activityLog.create({
          data: {
            jobId: message.jobId,
            action: "message.sent",
            entityType: "message",
            entityId: message.id,
            metadata: {
              messageId: message.id,
              channel: "sms",
              providerMessageId: result.providerMessageId,
              sentAt: sentAt.toISOString(),
            },
          },
        });
      }
    });

    logger.info("Sent outbound SMS message.", {
      messageId: message.id,
      jobId: message.jobId,
      provider: "twilio",
      providerMessageId: result.providerMessageId,
    });
  } catch (error) {
    const failureMessage =
      error instanceof Error ? error.message : "The SMS message could not be delivered.";

    await prismaClient.$transaction(async (tx) => {
      await tx.message.update({
        where: { id: message.id },
        data: {
          status: "failed",
        },
      });

      await tx.jobRecord.update({
        where: { id: jobId },
        data: {
          status: "failed",
          failedReason: failureMessage,
          processedAt: new Date(),
        },
      });

      if (message.jobId) {
        await tx.activityLog.create({
          data: {
            jobId: message.jobId,
            action: "message.failed",
            entityType: "message",
            entityId: message.id,
            metadata: {
              messageId: message.id,
              channel: "sms",
              errorMessage: failureMessage,
            },
          },
        });
      }
    });

    logger.error("Failed to send outbound SMS message.", {
      messageId: message.id,
      jobId: message.jobId,
      provider: "twilio",
    });

    throw error;
  }
}
