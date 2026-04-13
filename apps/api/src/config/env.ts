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
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  AWS_REGION: z.string().min(1),
  AWS_S3_BUCKET: z.string().min(1),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AWS_S3_PRESIGN_UPLOAD_EXPIRES_SECONDS: z.coerce.number().int().min(60).default(900),
  AWS_S3_PRESIGN_VIEW_EXPIRES_SECONDS: z.coerce.number().int().min(60).max(900).default(300),
  TWILIO_ACCOUNT_SID: z.string().default(""),
  TWILIO_AUTH_TOKEN: z.string().default(""),
  TWILIO_SMS_FROM: z.string().default(""),
  TWILIO_WEBHOOK_VALIDATE_SIGNATURES: z
    .string()
    .default("")
    .transform((value) => (value ? value === "true" : process.env.NODE_ENV === "production")),
  SENDGRID_API_KEY: z.string().default(""),
  SENDGRID_EMAIL_FROM: z.string().default(""),
  API_BASE_URL: z.string().url().default("http://localhost:4000"),
  DAILY_MANAGER_SUMMARY_CRON: z.string().default("0 7 * * *"),
  OPENAI_API_KEY: z.string().default(""),
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
  OPENAI_INTAKE_SUMMARY_MODEL: z.string().default("gpt-4.1-mini"),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default("12h"),
  AUTH_COOKIE_NAME: z.string().default("royal_auth_token"),
  FRONTEND_ORIGIN: z.string().default("http://localhost:3000"),
  AUTH_COOKIE_SECURE: z
    .string()
    .default("false")
    .transform((value) => value === "true"),
  AUTH_COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  SEED_OWNER_EMAIL: z.string().email().default("owner@example.com"),
  SEED_OWNER_PASSWORD: z.string().min(8).default("TempPassword123!"),
  SEED_OWNER_FULL_NAME: z.string().min(1).default("MVP Owner"),
  SEED_OWNER_PHONE: z.string().default(""),
});

export const env = envSchema.parse(process.env);
