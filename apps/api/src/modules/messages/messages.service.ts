import type { MessageChannel, MessageStatus, Prisma, PrismaClient, Role } from "@prisma/client";
import { HttpError } from "../../common/errors/http-error";
import { logger } from "../../common/logger/logger";
import { env } from "../../config/env";

export const MESSAGE_SEND_ROLES: Role[] = ["owner", "manager", "front_desk", "estimator"];
export const MESSAGE_READ_ROLES: Role[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];

export const MESSAGE_JOB_NAMES = {
  sms: "send_sms",
  email: "send_email",
} as const;

export const messageSelect = {
  id: true,
  jobId: true,
  customerId: true,
  channel: true,
  direction: true,
  subject: true,
  body: true,
  providerMessageId: true,
  status: true,
  sentByUserId: true,
  sentByAgent: true,
  createdAt: true,
  sentAt: true,
  customer: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
    },
  },
  sentByUser: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} satisfies Prisma.MessageSelect;

export const messageDetailSelect = {
  ...messageSelect,
  job: {
    select: {
      id: true,
      jobNumber: true,
      assignedTechnicianId: true,
    },
  },
} satisfies Prisma.MessageSelect;

export const messageQueueJobRecordSelect = {
  id: true,
  status: true,
  failedReason: true,
  createdAt: true,
  processedAt: true,
} satisfies Prisma.JobRecordSelect;

export function serializeMessage(message: {
  id: string;
  jobId: string | null;
  customerId: string | null;
  channel: MessageChannel;
  direction: string;
  subject: string | null;
  body: string;
  providerMessageId: string | null;
  status: MessageStatus;
  sentByUserId: string | null;
  sentByAgent: string | null;
  createdAt: Date;
  sentAt: Date | null;
  customer?: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string | null;
  } | null;
  sentByUser?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
}) {
  return {
    id: message.id,
    jobId: message.jobId,
    customerId: message.customerId,
    channel: message.channel,
    direction: message.direction,
    subject: message.subject,
    body: message.body,
    providerMessageId: message.providerMessageId,
    status: message.status,
    sentByUserId: message.sentByUserId,
    sentByAgent: message.sentByAgent,
    createdAt: message.createdAt.toISOString(),
    sentAt: message.sentAt?.toISOString() ?? null,
    customer: message.customer
      ? {
          ...message.customer,
        }
      : null,
    sentByUser: message.sentByUser
      ? {
          ...message.sentByUser,
        }
      : null,
  };
}

export function serializeQueueJob(jobRecord: {
  id: string;
  status: string;
  failedReason: string | null;
  createdAt: Date;
  processedAt: Date | null;
}) {
  return {
    id: jobRecord.id,
    status: jobRecord.status,
    failedReason: jobRecord.failedReason,
    createdAt: jobRecord.createdAt.toISOString(),
    processedAt: jobRecord.processedAt?.toISOString() ?? null,
  };
}

export async function assertMessageJobAccess(
  prismaClient: Pick<PrismaClient, "job">,
  input: { jobId: string; actorRole: Role; actorUserId: string }
) {
  const job = await prismaClient.job.findUnique({
    where: { id: input.jobId },
    select: {
      id: true,
      assignedTechnicianId: true,
    },
  });

  if (!job) {
    throw new HttpError(404, "Job not found.");
  }

  if (input.actorRole === "technician" && job.assignedTechnicianId !== input.actorUserId) {
    throw new HttpError(403, "You do not have access to this resource.");
  }

  return job;
}

export function assertCustomerHasSmsDestination(phone: string | null | undefined) {
  if (!phone?.trim()) {
    throw new HttpError(400, "The customer does not have a phone number for SMS delivery.");
  }
}

export function assertCustomerHasEmailDestination(email: string | null | undefined) {
  if (!email?.trim()) {
    throw new HttpError(400, "The customer does not have an email address for delivery.");
  }
}

export function assertMessageRetryable(status: MessageStatus, direction: string) {
  if (direction !== "outbound" || status !== "failed") {
    throw new HttpError(400, "Only failed outbound messages can be retried.");
  }
}

export function isSmsConfigured() {
  return Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_SMS_FROM);
}

export function isEmailConfigured() {
  return Boolean(env.SENDGRID_API_KEY && env.SENDGRID_EMAIL_FROM);
}

export function assertSmsConfigured() {
  if (!isSmsConfigured()) {
    throw new HttpError(503, "SMS delivery is not configured.");
  }
}

export function assertEmailConfigured() {
  if (!isEmailConfigured()) {
    throw new HttpError(503, "Email delivery is not configured.");
  }
}

export function buildQueuedMessageJobPayload(input: {
  messageId: string;
  channel: Extract<MessageChannel, "sms" | "email">;
  requestedById: string;
  originalMessageId?: string;
}) {
  return {
    type: input.channel === "sms" ? MESSAGE_JOB_NAMES.sms : MESSAGE_JOB_NAMES.email,
    messageId: input.messageId,
    requestedById: input.requestedById,
    originalMessageId: input.originalMessageId ?? null,
  } satisfies Prisma.InputJsonObject;
}

export function buildMessageQueuedMetadata(input: {
  messageId: string;
  channel: Extract<MessageChannel, "sms" | "email">;
  status: MessageStatus;
}) {
  return {
    messageId: input.messageId,
    channel: input.channel,
    status: input.status,
  } satisfies Prisma.InputJsonObject;
}

export function buildMessageSentMetadata(input: {
  messageId: string;
  providerMessageId: string | null;
  channel: Extract<MessageChannel, "sms" | "email">;
  sentAt: Date;
}) {
  return {
    messageId: input.messageId,
    providerMessageId: input.providerMessageId,
    channel: input.channel,
    sentAt: input.sentAt.toISOString(),
  } satisfies Prisma.InputJsonObject;
}

export function buildMessageFailedMetadata(input: {
  messageId: string;
  channel: Extract<MessageChannel, "sms" | "email">;
  errorMessage: string;
}) {
  return {
    messageId: input.messageId,
    channel: input.channel,
    errorMessage: input.errorMessage,
  } satisfies Prisma.InputJsonObject;
}

export function buildMessageRetriedMetadata(input: {
  originalMessageId: string;
  retriedMessageId: string;
  channel: Extract<MessageChannel, "sms" | "email">;
}) {
  return {
    originalMessageId: input.originalMessageId,
    retriedMessageId: input.retriedMessageId,
    channel: input.channel,
  } satisfies Prisma.InputJsonObject;
}

export function buildMessageDeliveredMetadata(input: {
  messageId: string;
  providerMessageId: string;
  status: MessageStatus;
}) {
  return {
    messageId: input.messageId,
    providerMessageId: input.providerMessageId,
    status: input.status,
  } satisfies Prisma.InputJsonObject;
}

const messageStatusOrder: Record<MessageStatus, number> = {
  queued: 0,
  processing: 1,
  sent: 2,
  delivered: 3,
  failed: 3,
};

export function shouldApplyMessageStatusTransition(
  currentStatus: MessageStatus,
  nextStatus: MessageStatus
) {
  if (currentStatus === nextStatus) {
    return false;
  }

  if (currentStatus === "delivered") {
    return false;
  }

  if (currentStatus === "failed" && nextStatus !== "delivered") {
    return false;
  }

  return messageStatusOrder[nextStatus] >= messageStatusOrder[currentStatus];
}

export function normalizeTwilioMessageStatus(status: string): MessageStatus | null {
  const normalized = status.trim().toLowerCase();

  if (normalized === "queued" || normalized === "accepted" || normalized === "sending") {
    return "processing";
  }

  if (normalized === "sent") {
    return "sent";
  }

  if (normalized === "delivered") {
    return "delivered";
  }

  if (normalized === "failed" || normalized === "undelivered") {
    return "failed";
  }

  return null;
}

export function normalizeSendgridEventStatus(event: string): MessageStatus | null {
  const normalized = event.trim().toLowerCase();

  if (normalized === "processed" || normalized === "deferred") {
    return "processing";
  }

  if (normalized === "delivered") {
    return "delivered";
  }

  if (normalized === "bounce" || normalized === "dropped") {
    return "failed";
  }

  return null;
}

export function logMessageEvent(
  message: string,
  input: {
    jobId?: string | null;
    customerId?: string | null;
    messageId?: string;
    queueJobId?: string;
    actorId?: string;
    channel?: string;
    provider?: string;
  }
) {
  logger.info(message, input);
}

export async function markMessageQueueingFailed(
  prismaClient: Pick<PrismaClient, "$transaction">,
  input: {
    messageId: string;
    jobRecordId: string;
    jobId: string;
    userId: string;
    channel: Extract<MessageChannel, "sms" | "email">;
    errorMessage: string;
  }
) {
  await prismaClient.$transaction(async (tx) => {
    await tx.message.update({
      where: { id: input.messageId },
      data: {
        status: "failed",
      },
    });

    await tx.jobRecord.update({
      where: { id: input.jobRecordId },
      data: {
        status: "failed",
        failedReason: input.errorMessage,
        processedAt: new Date(),
      },
    });

    await tx.activityLog.create({
      data: {
        jobId: input.jobId,
        userId: input.userId,
        action: "message.failed",
        entityType: "message",
        entityId: input.messageId,
        metadata: buildMessageFailedMetadata({
          messageId: input.messageId,
          channel: input.channel,
          errorMessage: input.errorMessage,
        }),
      },
    });
  });
}
