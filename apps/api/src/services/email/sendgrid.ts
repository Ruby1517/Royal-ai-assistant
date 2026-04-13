import sgMail from "@sendgrid/mail";
import { env } from "../../config/env";

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export async function sendEmail(input: SendEmailInput) {
  if (!env.SENDGRID_API_KEY || !env.SENDGRID_EMAIL_FROM) {
    throw new Error("SendGrid is not configured.");
  }

  sgMail.setApiKey(env.SENDGRID_API_KEY);

  await sgMail.send({
    to: input.to,
    from: env.SENDGRID_EMAIL_FROM,
    subject: input.subject,
    html: input.html,
    text: input.text,
  });
}
