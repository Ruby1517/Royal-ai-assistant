import type { DamageSeverity, MediaCategory, Prisma } from "@prisma/client";
import OpenAI from "openai";
import { z } from "zod";
import { env } from "../../env";

const DAMAGE_AREA_OPTIONS = [
  "front_bumper",
  "rear_bumper",
  "hood",
  "trunk",
  "roof",
  "windshield",
  "left_fender",
  "right_fender",
  "left_front_door",
  "right_front_door",
  "left_rear_door",
  "right_rear_door",
  "left_headlight",
  "right_headlight",
  "left_taillight",
  "right_taillight",
  "grille",
  "quarter_panel",
  "mirror",
  "wheel",
] as const;
const MAX_AI_INPUT_IMAGES = 6;

export const AI_INTAKE_SUMMARY_PROMPT_VERSION = "week7_intake_summary_v1";
export const AI_INTAKE_SUMMARY_IMAGE_PROMPT_VERSION = "week7_5_intake_summary_v1";

export const aiIntakeSummaryOutputSchema = z.object({
  narrativeSummary: z.string().trim().min(1).max(1500),
  severitySuggestion: z.enum(["minor", "moderate", "severe", "unknown"]),
  affectedAreasSuggestion: z.array(z.enum(DAMAGE_AREA_OPTIONS)).max(DAMAGE_AREA_OPTIONS.length),
  missingInfo: z.array(z.string().trim().min(1).max(200)).max(10),
  confidenceNotes: z.string().trim().min(1).max(500),
});

export type AiIntakeSummaryOutput = z.infer<typeof aiIntakeSummaryOutputSchema>;

export type AiIntakeSummaryContext = {
  job: {
    id: string;
    jobNumber: string;
    status: string;
    priority: string;
    source: string;
    intakeNotes: string | null;
  };
  customer: {
    firstName: string;
    lastName: string;
  };
  vehicle: {
    year: number | null;
    make: string | null;
    model: string | null;
    color: string | null;
    plateNumber: string | null;
    vin: string | null;
  };
  damageReport: {
    severity: DamageSeverity | null;
    humanSummary: string | null;
    estimatorNotes: string | null;
    affectedAreas: Prisma.JsonValue | null;
  } | null;
  media: Array<{
    category: MediaCategory;
    caption: string | null;
    fileType: string;
    createdAt: Date;
    readUrl?: string;
  }>;
};

export function buildAiImageInputs(media: ReadonlyArray<AiIntakeSummaryContext["media"][number]>) {
  return media
    .filter((item) => typeof item.readUrl === "string")
    .slice(0, MAX_AI_INPUT_IMAGES)
    .map((item) => ({
      type: "input_image" as const,
      image_url: item.readUrl as string,
      detail: "low" as const,
    }));
}

export function buildAiIntakeSummaryPrompt(context: AiIntakeSummaryContext) {
  return [
    "Generate a draft intake summary for an auto collision repair job.",
    "This is a first-pass assistant output for staff review only.",
    "Do not state anything as certain when the context is incomplete.",
    "If image evidence is weak or missing, say so in missingInfo or confidenceNotes.",
    "",
    `Job number: ${context.job.jobNumber}`,
    `Job status: ${context.job.status}`,
    `Priority: ${context.job.priority}`,
    `Source: ${context.job.source}`,
    `Intake notes: ${context.job.intakeNotes ?? "None provided."}`,
    "",
    `Customer: ${context.customer.firstName} ${context.customer.lastName}`,
    `Vehicle: ${
      [context.vehicle.year, context.vehicle.make, context.vehicle.model]
        .filter(Boolean)
        .join(" ") || "Unknown vehicle"
    }`,
    `Vehicle color: ${context.vehicle.color ?? "Unknown"}`,
    `Plate number: ${context.vehicle.plateNumber ?? "Unknown"}`,
    `VIN: ${context.vehicle.vin ?? "Unknown"}`,
    "",
    `Existing damage report severity: ${context.damageReport?.severity ?? "None"}`,
    `Existing damage report summary: ${context.damageReport?.humanSummary ?? "None"}`,
    `Existing estimator notes: ${context.damageReport?.estimatorNotes ?? "None"}`,
    `Existing damage report affected areas: ${
      context.damageReport?.affectedAreas
        ? JSON.stringify(context.damageReport.affectedAreas)
        : "None"
    }`,
    "",
    "Job media metadata:",
    context.media.length
      ? context.media
          .map(
            (item, index) =>
              `${index + 1}. ${item.category} | ${item.fileType} | ${item.caption ?? "No caption"} | ${item.createdAt.toISOString()}`
          )
          .join("\n")
      : "No uploaded media.",
    "",
    `Image inputs included: ${
      context.media.some((item) => typeof item.readUrl === "string") ? "yes" : "no"
    }.`,
    "If image inputs are included, use them only as supporting evidence and state uncertainty when coverage is weak.",
    "",
    "Return JSON only with keys:",
    JSON.stringify({
      narrativeSummary: "string",
      severitySuggestion: "minor | moderate | severe | unknown",
      affectedAreasSuggestion: ["front_bumper"],
      missingInfo: ["Need photo of rear side"],
      confidenceNotes: "string",
    }),
  ].join("\n");
}

function extractJsonObject(input: string) {
  const fencedMatch = input.match(/```json\s*([\s\S]*?)```/i);

  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }

  const start = input.indexOf("{");
  const end = input.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("AI response did not contain a valid JSON object.");
  }

  return input.slice(start, end + 1);
}

export async function generateAiIntakeSummary(context: AiIntakeSummaryContext) {
  if (!env.OPENAI_API_KEY) {
    throw new Error("OpenAI is not configured.");
  }

  const client = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
  });

  const imageInputs = buildAiImageInputs(context.media);

  const response = await client.responses.create({
    model: env.OPENAI_INTAKE_SUMMARY_MODEL,
    input: [
      {
        role: "system",
        content: [
          {
            type: "input_text",
            text: "You are assisting auto collision shop staff. Produce a concise draft intake summary. Return JSON only. Be explicit about uncertainty.",
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: buildAiIntakeSummaryPrompt(context),
          },
          ...imageInputs,
        ],
      },
    ],
  });

  const parsed = JSON.parse(extractJsonObject(response.output_text));
  const normalized = aiIntakeSummaryOutputSchema.parse(parsed);

  return {
    output: {
      ...normalized,
      affectedAreasSuggestion: Array.from(new Set(normalized.affectedAreasSuggestion)),
      missingInfo: Array.from(new Set(normalized.missingInfo)),
    },
    model: env.OPENAI_INTAKE_SUMMARY_MODEL,
    promptVersion: imageInputs.length
      ? AI_INTAKE_SUMMARY_IMAGE_PROMPT_VERSION
      : AI_INTAKE_SUMMARY_PROMPT_VERSION,
    usedImageUrls: imageInputs.length > 0,
    preparedImageCount: imageInputs.length,
  };
}
