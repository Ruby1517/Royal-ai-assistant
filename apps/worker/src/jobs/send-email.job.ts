import { prisma } from "../prisma";
import { sendEmail } from "../services/email/send-email";
import { logger } from "../services/logger/logger";

export type SendEmailJobPayload = {
  messageId: string;
};

type RunSendEmailJobDependencies = {
  prismaClient?: typeof prisma;
  sendEmailProvider?: typeof sendEmail;
};

export async function runSendEmailJob(
  jobId: string,
  payload: SendEmailJobPayload,
  dependencies: RunSendEmailJobDependencies = {}
) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const sendEmailProvider = dependencies.sendEmailProvider ?? sendEmail;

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
          email: true,
        },
      },
      subject: true,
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
          channel: "email",
          messageId: message.id,
          providerMessageId: message.providerMessageId,
          skipped: "already_sent",
        },
      },
    });

    return;
  }

  if (!message || !message.customer?.email?.trim() || !message.subject?.trim()) {
    const error = new Error("The email message could not be resolved to a deliverable payload.");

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
              channel: "email",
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
    const result = await sendEmailProvider({
      to: message.customer.email,
      subject: message.subject,
      text: message.body,
      html: `<p>${escapeHtml(message.body).replace(/\n/g, "<br />")}</p>`,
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
            channel: "email",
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
              channel: "email",
              providerMessageId: result.providerMessageId,
              sentAt: sentAt.toISOString(),
            },
          },
        });
      }
    });

    logger.info("Sent outbound email message.", {
      messageId: message.id,
      jobId: message.jobId,
      provider: "sendgrid",
      providerMessageId: result.providerMessageId,
    });
  } catch (error) {
    const failureMessage =
      error instanceof Error ? error.message : "The email message could not be delivered.";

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
              channel: "email",
              errorMessage: failureMessage,
            },
          },
        });
      }
    });

    logger.error("Failed to send outbound email message.", {
      messageId: message.id,
      jobId: message.jobId,
      provider: "sendgrid",
    });

    throw error;
  }
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
