import twilio from "twilio";
import { env } from "../../config/env";

export type SendSmsInput = {
  to: string;
  body: string;
};

export async function sendSms(input: SendSmsInput) {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_SMS_FROM) {
    throw new Error("Twilio is not configured.");
  }

  const client = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);

  await client.messages.create({
    to: input.to,
    from: env.TWILIO_SMS_FROM,
    body: input.body,
  });
}
