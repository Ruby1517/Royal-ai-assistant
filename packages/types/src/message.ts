export type MessageChannel = "sms" | "email" | "internal";
export type MessageDirection = "inbound" | "outbound";
export type MessageStatus = "queued" | "sent" | "delivered" | "failed" | "read";

export type Message = {
  id: string;
  customerId?: string;
  jobId?: string;
  channel: MessageChannel;
  direction: MessageDirection;
  status: MessageStatus;
  subject?: string;
  body: string;
  externalId?: string;
  sentAt?: string;
  createdAt: string;
};
