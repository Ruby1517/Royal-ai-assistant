import { MediaCategory } from "@prisma/client";
import { z } from "zod";

export const SUPPORTED_MEDIA_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const MAX_MEDIA_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const trimmedOptionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

export const presignUploadSchema = z.object({
  jobId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(255),
  fileType: z.enum(SUPPORTED_MEDIA_MIME_TYPES),
  fileSize: z.coerce.number().int().positive().max(MAX_MEDIA_FILE_SIZE_BYTES),
  category: z.nativeEnum(MediaCategory),
});

export const registerMediaSchema = z.object({
  fileKey: z.string().trim().min(1).max(1024),
  fileType: z.enum(SUPPORTED_MEDIA_MIME_TYPES),
  category: z.nativeEnum(MediaCategory),
  caption: trimmedOptionalString,
});

export const mediaIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const booleanQueryValueSchema = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .optional()
  .transform((value) => {
    if (typeof value === "boolean") {
      return value;
    }

    return value === "true";
  });

export const mediaReadUrlsQuerySchema = z.object({
  imagesOnly: booleanQueryValueSchema.default(false),
});
