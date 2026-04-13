import { randomUUID } from "node:crypto";
import type { PrismaClient, Role } from "@prisma/client";
import { type RequestHandler, Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { buildS3ObjectUrl, createPresignedUploadUrl } from "../../services/s3/storage";
import { presignUploadSchema } from "./uploads.schemas";
import {
  JOB_MEDIA_UPLOAD_ROLES,
  assertJobExistsForMedia,
  assertJobMediaUploadAccess,
  buildJobMediaKey,
} from "./uploads.service";

type UploadsRouterDependencies = {
  prismaClient?: Pick<PrismaClient, "job">;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
  storageService?: {
    createPresignedUploadUrl: typeof createPresignedUploadUrl;
    buildS3ObjectUrl: typeof buildS3ObjectUrl;
  };
};

export function createUploadsRouter(dependencies: UploadsRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const storageService = dependencies.storageService ?? {
    createPresignedUploadUrl,
    buildS3ObjectUrl,
  };
  const router = Router();

  router.use(authMiddleware);

  router.post(
    "/presign",
    roleGuard(...JOB_MEDIA_UPLOAD_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const input = presignUploadSchema.parse(request.body);
      const job = await assertJobExistsForMedia(prismaClient, input.jobId);

      assertJobMediaUploadAccess(actor, job, input.category);

      const fileKey = buildJobMediaKey({
        jobId: input.jobId,
        category: input.category,
        fileName: input.fileName,
        fileType: input.fileType,
        suffix: randomUUID().slice(0, 8),
      });
      // TODO: Add malware scanning / moderation hooks before registration in a later phase.
      const upload = await storageService.createPresignedUploadUrl({
        key: fileKey,
        contentType: input.fileType,
      });

      response.json({
        uploadUrl: upload.uploadUrl,
        expiresInSeconds: upload.expiresInSeconds,
        method: "PUT",
        headers: {
          "Content-Type": input.fileType,
        },
        fileKey,
        fileUrl: storageService.buildS3ObjectUrl(fileKey),
      });
    })
  );

  return router;
}

export const uploadsRouter = createUploadsRouter();
