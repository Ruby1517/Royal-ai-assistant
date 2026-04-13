import { apiFetch } from "@/lib/api/client";
import type { UserRole } from "@/lib/auth/types";

export type MessageChannel = "sms" | "email";
export type MessageDirection = "inbound" | "outbound";
export type MessageStatus = "queued" | "processing" | "sent" | "delivered" | "failed";

export type MessageStaffSummary = {
  id: string;
  fullName: string;
  role: UserRole;
};

export type JobMessage = {
  id: string;
  jobId: string | null;
  customerId: string | null;
  channel: MessageChannel;
  direction: MessageDirection;
  subject: string | null;
  body: string;
  providerMessageId: string | null;
  status: MessageStatus;
  sentByUserId: string | null;
  sentByAgent: string | null;
  createdAt: string;
  sentAt: string | null;
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string | null;
  } | null;
  sentByUser: MessageStaffSummary | null;
};

export type MessageQueueJob = {
  id: string;
  status: string;
  failedReason: string | null;
  createdAt: string;
  processedAt: string | null;
};

export type JobMessagesResponse = {
  messages: JobMessage[];
};

export type QueueMessageResponse = {
  queued: true;
  message: JobMessage;
  latestQueueJob: MessageQueueJob;
};

export type SendSmsInput = {
  body: string;
};

export type SendEmailInput = {
  subject: string;
  body: string;
};

export async function listJobMessages(jobId: string) {
  return apiFetch<JobMessagesResponse>(`/api/jobs/${jobId}/messages`);
}

export async function sendJobSms(jobId: string, input: SendSmsInput) {
  return apiFetch<QueueMessageResponse>(`/api/jobs/${jobId}/messages/sms`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function sendJobEmail(jobId: string, input: SendEmailInput) {
  return apiFetch<QueueMessageResponse>(`/api/jobs/${jobId}/messages/email`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function retryMessage(messageId: string) {
  return apiFetch<QueueMessageResponse>(`/api/messages/${messageId}/retry`, {
    method: "POST",
  });
}
