import { DamageSeverity } from "@prisma/client";
import { z } from "zod";

const trimmedOptionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const nullableTrimmedString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null));

export const DAMAGE_AREA_OPTIONS = [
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
  "other",
] as const;

export const affectedAreasSchema = z
  .object({
    areas: z.array(z.enum(DAMAGE_AREA_OPTIONS)).min(1).max(DAMAGE_AREA_OPTIONS.length),
    otherText: trimmedOptionalString,
  })
  .superRefine((value, context) => {
    if (new Set(value.areas).size !== value.areas.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Affected areas must not contain duplicates.",
        path: ["areas"],
      });
    }

    if (value.areas.includes("other") && !value.otherText) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide details when selecting Other.",
        path: ["otherText"],
      });
    }

    if (!value.areas.includes("other") && value.otherText) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Other details can only be provided when Other is selected.",
        path: ["otherText"],
      });
    }
  });

export const upsertDamageReportSchema = z.object({
  severity: z.nativeEnum(DamageSeverity),
  affectedAreas: affectedAreasSchema,
  humanSummary: nullableTrimmedString,
  estimatorNotes: nullableTrimmedString,
});
