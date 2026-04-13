import { z } from "zod";

export const jobMessageParamsSchema = z.object({
  id: z.string().uuid(),
});

export const messageIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const sendSmsMessageSchema = z.object({
  body: z.string().trim().min(1).max(1600),
});

export const sendEmailMessageSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10000),
});

export const twilioStatusCallbackSchema = z.object({
  MessageSid: z.string().trim().min(1),
  MessageStatus: z.string().trim().min(1),
});

export const sendgridEventSchema = z.object({
  event: z.string().trim().min(1),
  sg_message_id: z.string().trim().optional(),
  timestamp: z.number().int().optional(),
});

export const sendgridEventBatchSchema = z.array(sendgridEventSchema);
