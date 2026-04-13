import { z } from "zod";
import { DAMAGE_AREA_OPTIONS } from "./damage-report.schemas";

export const AI_INTAKE_SUMMARY_TRIGGER_ROLES = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
] as const;

export const AI_INTAKE_SUMMARY_ALLOWED_AREAS = DAMAGE_AREA_OPTIONS.filter(
  (area) => area !== "other"
);
const AI_INTAKE_SUMMARY_ALLOWED_AREA_ENUM = AI_INTAKE_SUMMARY_ALLOWED_AREAS as [
  (typeof AI_INTAKE_SUMMARY_ALLOWED_AREAS)[number],
  ...(typeof AI_INTAKE_SUMMARY_ALLOWED_AREAS)[number][],
];

export const aiIntakeSummaryOutputSchema = z.object({
  narrativeSummary: z.string().trim().min(1).max(1500),
  severitySuggestion: z.enum(["minor", "moderate", "severe", "unknown"]),
  affectedAreasSuggestion: z.array(z.enum(AI_INTAKE_SUMMARY_ALLOWED_AREA_ENUM)).max(20),
  missingInfo: z.array(z.string().trim().min(1).max(200)).max(10),
  confidenceNotes: z.string().trim().min(1).max(500),
});

export type AiIntakeSummaryOutput = z.infer<typeof aiIntakeSummaryOutputSchema>;

export const aiIntakeSummaryRunParamsSchema = z.object({
  id: z.string().uuid(),
});
