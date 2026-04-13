import sgMail from "@sendgrid/mail";
import { env } from "../../env";

export type EmailPayload = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export type EmailSendResult = {
  providerMessageId: string | null;
};

export async function sendEmail(payload: EmailPayload) {
  if (!env.SENDGRID_API_KEY || !env.SENDGRID_EMAIL_FROM) {
    throw new Error("SendGrid is not configured.");
  }

  sgMail.setApiKey(env.SENDGRID_API_KEY);

  const [response] = await sgMail.send({
    to: payload.to,
    from: env.SENDGRID_EMAIL_FROM,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
  });

  return {
    providerMessageId: response.headers["x-message-id"] ?? null,
  } satisfies EmailSendResult;
}
