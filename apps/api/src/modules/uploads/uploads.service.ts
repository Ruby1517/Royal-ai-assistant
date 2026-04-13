import path from "node:path";
import type { MediaCategory, Prisma, PrismaClient, Role } from "@prisma/client";
import { HttpError } from "../../common/errors/http-error";
import type { SUPPORTED_MEDIA_MIME_TYPES } from "./uploads.schemas";

export const JOB_MEDIA_UPLOAD_ROLES: Role[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];

export const MEDIA_DELETE_ROLES: Role[] = ["owner", "manager", "front_desk"];

const MEDIA_FILE_EXTENSION_BY_MIME_TYPE: Record<
  (typeof SUPPORTED_MEDIA_MIME_TYPES)[number],
  string
> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

export function sanitizeUploadFileName(fileName: string) {
  const parsedName = path.parse(fileName);
  const baseName = parsedName.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  const safeBaseName = baseName || "upload";

  return safeBaseName;
}

export function getFileExtensionForMimeType(fileType: (typeof SUPPORTED_MEDIA_MIME_TYPES)[number]) {
  return MEDIA_FILE_EXTENSION_BY_MIME_TYPE[fileType];
}

export function buildJobMediaKey(input: {
  jobId: string;
  category: MediaCategory;
  fileName: string;
  fileType: (typeof SUPPORTED_MEDIA_MIME_TYPES)[number];
  now?: Date;
  suffix?: string;
}) {
  const timestamp = (input.now ?? new Date()).toISOString().replace(/[:.]/g, "-");
  const suffix = (input.suffix ?? "file").replace(/[^a-z0-9-]/gi, "").slice(0, 12) || "file";
  const sanitizedFileName = sanitizeUploadFileName(input.fileName);
  const extension = getFileExtensionForMimeType(input.fileType);

  return `royal-auto/jobs/${input.jobId}/${input.category}/${timestamp}-${suffix}-${sanitizedFileName}${extension}`;
}

export function buildExpectedMediaKeyPrefix(input: {
  jobId: string;
  category: MediaCategory;
}) {
  return `royal-auto/jobs/${input.jobId}/${input.category}/`;
}

export function assertMediaKeyMatchesJob(input: {
  jobId: string;
  category: MediaCategory;
  fileKey: string;
}) {
  if (
    input.fileKey.includes("..") ||
    input.fileKey.includes("\\") ||
    !input.fileKey.startsWith(buildExpectedMediaKeyPrefix(input))
  ) {
    throw new HttpError(400, "Uploaded file key does not match the selected job and category.");
  }
}

export async function assertJobExistsForMedia(
  prismaClient: Pick<PrismaClient, "job">,
  jobId: string
) {
  const job = await prismaClient.job.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      assignedTechnicianId: true,
    },
  });

  if (!job) {
    throw new HttpError(404, "Job not found.");
  }

  return job;
}

export function assertJobMediaUploadAccess(
  actor: { id: string; role: Role },
  job: { assignedTechnicianId: string | null },
  category: MediaCategory
) {
  if (actor.role !== "technician") {
    return;
  }

  if (job.assignedTechnicianId !== actor.id) {
    throw new HttpError(403, "You can only upload media to jobs assigned to you.");
  }

  if (category !== "progress_photo") {
    throw new HttpError(403, "Technicians can only upload progress photos.");
  }
}

export function buildMediaCreatedMetadata(input: {
  mediaId: string;
  fileKey: string;
  fileType: string;
  category: MediaCategory;
}) {
  return {
    mediaId: input.mediaId,
    fileKey: input.fileKey,
    fileType: input.fileType,
    category: input.category,
  };
}

export function buildMediaDeletedMetadata(input: {
  mediaId: string;
  fileKey: string;
  category: MediaCategory;
}) {
  return {
    mediaId: input.mediaId,
    fileKey: input.fileKey,
    category: input.category,
  };
}

export function serializeMediaFile(media: {
  id: string;
  jobId: string;
  uploadedById: string | null;
  fileUrl: string;
  fileKey: string;
  fileType: string;
  category: MediaCategory;
  caption: string | null;
  createdAt: Date;
  uploadedBy?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
  viewUrl?: string;
}) {
  return {
    ...media,
    createdAt: media.createdAt.toISOString(),
  };
}

export const mediaFileSelect = {
  id: true,
  jobId: true,
  uploadedById: true,
  fileUrl: true,
  fileKey: true,
  fileType: true,
  category: true,
  caption: true,
  createdAt: true,
  uploadedBy: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} satisfies Prisma.MediaFileSelect;
