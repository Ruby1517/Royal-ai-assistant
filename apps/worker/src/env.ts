import { existsSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { z } from "zod";

const envPath = path.resolve(process.cwd(), ".env");

if (existsSync(envPath)) {
  config({ path: envPath });
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  AWS_REGION: z.string().min(1),
  AWS_S3_BUCKET: z.string().min(1),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AWS_S3_PRESIGN_VIEW_EXPIRES_SECONDS: z.coerce.number().int().min(60).max(900).default(300),
  TWILIO_ACCOUNT_SID: z.string().default(""),
  TWILIO_AUTH_TOKEN: z.string().default(""),
  TWILIO_SMS_FROM: z.string().default(""),
  API_BASE_URL: z.string().default(""),
  DAILY_MANAGER_SUMMARY_CRON: z.string().default("0 7 * * *"),
  SENDGRID_API_KEY: z.string().default(""),
  SENDGRID_EMAIL_FROM: z.string().default(""),
  OPENAI_API_KEY: z.string().default(""),
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
  OPENAI_INTAKE_SUMMARY_MODEL: z.string().default("gpt-4.1-mini"),
});

export const env = envSchema.parse(process.env);
