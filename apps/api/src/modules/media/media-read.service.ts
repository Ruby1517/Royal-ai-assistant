import type { MediaCategory, Role } from "@prisma/client";
import { HttpError } from "../../common/errors/http-error";

export const JOB_MEDIA_READ_ROLES: Role[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];

export const AI_SUPPORTED_IMAGE_FILE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function isSupportedAiImageFileType(fileType: string) {
  return AI_SUPPORTED_IMAGE_FILE_TYPES.has(fileType);
}

export function buildSignedMediaReadPayload(input: {
  mediaId: string;
  fileType: string;
  category: MediaCategory;
  readUrl: string;
  expiresAt: Date;
}) {
  return {
    mediaId: input.mediaId,
    fileType: input.fileType,
    category: input.category,
    readUrl: input.readUrl,
    expiresAt: input.expiresAt.toISOString(),
  };
}

export function assertReadableMediaFileKey(fileKey: string) {
  if (
    !fileKey.trim() ||
    fileKey.includes("..") ||
    fileKey.includes("\\") ||
    fileKey.startsWith("/")
  ) {
    throw new HttpError(400, "Invalid media file key.");
  }
}
