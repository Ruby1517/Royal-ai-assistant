import twilio from "twilio";
import { env } from "../../env";

export type SmsPayload = {
  to: string;
  body: string;
};

export type SmsSendResult = {
  providerMessageId: string | null;
};

export async function sendSms(payload: SmsPayload) {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_SMS_FROM) {
    throw new Error("Twilio is not configured.");
  }

  const client = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);

  const statusCallback =
    env.API_BASE_URL.trim().length > 0
      ? `${env.API_BASE_URL.replace(/\/$/, "")}/api/webhooks/twilio`
      : undefined;

  const message = await client.messages.create({
    to: payload.to,
    from: env.TWILIO_SMS_FROM,
    body: payload.body,
    statusCallback,
  });

  return {
    providerMessageId: message.sid ?? null,
  } satisfies SmsSendResult;
}
