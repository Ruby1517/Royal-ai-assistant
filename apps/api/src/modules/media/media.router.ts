import type { PrismaClient, Role } from "@prisma/client";
import { type RequestHandler, Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { logger } from "../../common/logger/logger";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import {
  createPresignedViewUrl,
  deleteStoredObject,
  getSignedReadUrlExpiresAt,
} from "../../services/s3/storage";
import { assertJobReadAccess } from "../jobs/jobs.service";
import { mediaIdParamsSchema } from "../uploads/uploads.schemas";
import { MEDIA_DELETE_ROLES, buildMediaDeletedMetadata } from "../uploads/uploads.service";
import {
  JOB_MEDIA_READ_ROLES,
  assertReadableMediaFileKey,
  buildSignedMediaReadPayload,
} from "./media-read.service";

type MediaRouterDependencies = {
  prismaClient?: Pick<PrismaClient, "$transaction" | "mediaFile" | "activityLog">;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
  storageService?: {
    deleteStoredObject: typeof deleteStoredObject;
    createPresignedViewUrl: typeof createPresignedViewUrl;
    getSignedReadUrlExpiresAt: typeof getSignedReadUrlExpiresAt;
  };
};

export function createMediaRouter(dependencies: MediaRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const storageService = dependencies.storageService ?? {
    deleteStoredObject,
    createPresignedViewUrl,
    getSignedReadUrlExpiresAt,
  };
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/:id/read-url",
    roleGuard(...JOB_MEDIA_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = mediaIdParamsSchema.parse(request.params);
      logger.info("Generating signed media read URL.", {
        mediaId: id,
        actorId: actor.id,
      });

      const media = await prismaClient.mediaFile.findUnique({
        where: { id },
        select: {
          id: true,
          jobId: true,
          fileKey: true,
          fileType: true,
          category: true,
          job: {
            select: {
              id: true,
              assignedTechnicianId: true,
            },
          },
        },
      });

      if (!media || !media.job) {
        logger.warn("Signed media read URL failed because media was not found.", {
          mediaId: id,
          actorId: actor.id,
        });
        throw new HttpError(404, "Media file not found.");
      }

      try {
        assertJobReadAccess(actor, media.job);
      } catch (error) {
        logger.warn("Signed media read URL authorization failed.", {
          mediaId: id,
          jobId: media.jobId,
          actorId: actor.id,
        });
        throw error;
      }

      assertReadableMediaFileKey(media.fileKey);

      try {
        const [readUrl, expiresAt] = await Promise.all([
          storageService.createPresignedViewUrl(media.fileKey),
          Promise.resolve(storageService.getSignedReadUrlExpiresAt()),
        ]);

        response.json({
          media: buildSignedMediaReadPayload({
            mediaId: media.id,
            fileType: media.fileType,
            category: media.category,
            readUrl,
            expiresAt,
          }),
        });
      } catch (error) {
        logger.error("Signed media read URL generation failed.", {
          mediaId: id,
          jobId: media.jobId,
          actorId: actor.id,
        });
        throw new HttpError(502, "Media read URL could not be generated.");
      }
    })
  );

  router.delete(
    "/:id",
    roleGuard(...MEDIA_DELETE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = mediaIdParamsSchema.parse(request.params);
      const existingMedia = await prismaClient.mediaFile.findUnique({
        where: { id },
        select: {
          id: true,
          jobId: true,
          fileKey: true,
          category: true,
        },
      });

      if (!existingMedia) {
        throw new HttpError(404, "Media file not found.");
      }

      await prismaClient.$transaction(async (tx) => {
        await tx.mediaFile.delete({
          where: { id },
        });

        await tx.activityLog.create({
          data: {
            jobId: existingMedia.jobId,
            userId: actor.id,
            action: "media.deleted",
            entityType: "media_file",
            entityId: existingMedia.id,
            metadata: buildMediaDeletedMetadata({
              mediaId: existingMedia.id,
              fileKey: existingMedia.fileKey,
              category: existingMedia.category,
            }),
          },
        });
      });

      try {
        await storageService.deleteStoredObject(existingMedia.fileKey);
      } catch (error) {
        console.error("Failed to delete S3 object after media record removal.", error);
      }

      response.status(204).send();
    })
  );

  return router;
}

export const mediaRouter = createMediaRouter();
