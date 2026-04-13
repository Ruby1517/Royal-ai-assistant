import type { PrismaClient } from "@prisma/client";
import { Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { assertJobReadAccess } from "../jobs/jobs.service";
import { estimateIdParamsSchema, updateEstimateSchema } from "./estimate.schemas";
import {
  ESTIMATE_APPROVE_ROLES,
  ESTIMATE_READ_ROLES,
  ESTIMATE_WRITE_ROLES,
  assertEstimateEditable,
  buildEstimateApprovedMetadata,
  buildEstimateCreatedMetadata,
  buildEstimateNumber,
  buildEstimateSupersededMetadata,
  buildEstimateUpdateMetadata,
  calculateEstimateTotals,
  estimateDetailSelect,
  serializeEstimate,
} from "./estimates.service";

type EstimatesRouterDependencies = {
  prismaClient?: PrismaClient;
};

export function createEstimatesRouter(dependencies: EstimatesRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const estimatesRouter = Router();

  estimatesRouter.use(requireAuth);

  estimatesRouter.get(
    "/:id",
    requireRoles(...ESTIMATE_READ_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = estimateIdParamsSchema.parse(request.params);
      const estimate = await prismaClient.estimate.findUnique({
        where: { id },
        select: estimateDetailSelect,
      });

      if (!estimate) {
        throw new HttpError(404, "Estimate not found.");
      }

      assertJobReadAccess(actor, estimate.job);

      response.json({
        estimate: serializeEstimate(estimate),
      });
    })
  );

  estimatesRouter.patch(
    "/:id",
    requireRoles(...ESTIMATE_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = estimateIdParamsSchema.parse(request.params);
      const input = updateEstimateSchema.parse(request.body);
      const existingEstimate = await prismaClient.estimate.findUnique({
        where: { id },
        select: estimateDetailSelect,
      });

      if (!existingEstimate) {
        throw new HttpError(404, "Estimate not found.");
      }

      assertJobReadAccess(actor, existingEstimate.job);

      if (existingEstimate.status === "approved") {
        response.json({
          estimate: serializeEstimate(existingEstimate),
        });
        return;
      }

      assertEstimateEditable(existingEstimate.status);

      const totals = calculateEstimateTotals({
        laborAmount: input.laborAmount ?? Number(existingEstimate.laborAmount.toString()),
        partsAmount: input.partsAmount ?? Number(existingEstimate.partsAmount.toString()),
        paintAmount: input.paintAmount ?? Number(existingEstimate.paintAmount.toString()),
        otherAmount: input.otherAmount ?? Number(existingEstimate.otherAmount.toString()),
      });

      const updatedEstimate = await prismaClient.$transaction(async (tx) => {
        const estimate = await tx.estimate.update({
          where: { id },
          data: {
            laborAmount: totals.laborAmount,
            partsAmount: totals.partsAmount,
            paintAmount: totals.paintAmount,
            otherAmount: totals.otherAmount,
            totalAmount: totals.totalAmount,
            summary: input.summary?.trim() ?? existingEstimate.summary,
          },
          select: estimateDetailSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId: estimate.jobId,
            userId: actor.id,
            action: "estimate.updated",
            entityType: "estimate",
            entityId: estimate.id,
            metadata: buildEstimateUpdateMetadata(existingEstimate, estimate),
          },
        });

        return estimate;
      });

      response.json({
        estimate: serializeEstimate(updatedEstimate),
      });
    })
  );

  estimatesRouter.post(
    "/:id/approve",
    requireRoles(...ESTIMATE_APPROVE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = estimateIdParamsSchema.parse(request.params);
      const existingEstimate = await prismaClient.estimate.findUnique({
        where: { id },
        select: estimateDetailSelect,
      });

      if (!existingEstimate) {
        throw new HttpError(404, "Estimate not found.");
      }

      assertJobReadAccess(actor, existingEstimate.job);

      if (existingEstimate.status === "approved") {
        response.json({
          estimate: serializeEstimate(existingEstimate),
        });
        return;
      }

      assertEstimateEditable(existingEstimate.status);

      const approvedAt = new Date();

      const approvedEstimate = await prismaClient.$transaction(async (tx) => {
        const supersededEstimates = await tx.estimate.findMany({
          where: {
            jobId: existingEstimate.jobId,
            id: { not: existingEstimate.id },
            status: { in: ["draft", "approved"] },
          },
          select: {
            id: true,
            estimateNumber: true,
          },
        });

        if (supersededEstimates.length) {
          await tx.estimate.updateMany({
            where: {
              id: {
                in: supersededEstimates.map((estimate) => estimate.id),
              },
            },
            data: {
              status: "superseded",
            },
          });
        }

        const estimate = await tx.estimate.update({
          where: { id: existingEstimate.id },
          data: {
            status: "approved",
            approvedById: actor.id,
            approvedAt,
          },
          select: estimateDetailSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId: estimate.jobId,
            userId: actor.id,
            action: "estimate.approved",
            entityType: "estimate",
            entityId: estimate.id,
            metadata: buildEstimateApprovedMetadata({
              estimateId: estimate.id,
              estimateNumber: estimate.estimateNumber,
              approvedById: actor.id,
              approvedAt,
            }),
          },
        });

        for (const supersededEstimate of supersededEstimates) {
          await tx.activityLog.create({
            data: {
              jobId: estimate.jobId,
              userId: actor.id,
              action: "estimate.superseded",
              entityType: "estimate",
              entityId: supersededEstimate.id,
              metadata: buildEstimateSupersededMetadata({
                estimateId: supersededEstimate.id,
                estimateNumber: supersededEstimate.estimateNumber,
                replacementEstimateId: estimate.id,
                replacementEstimateNumber: estimate.estimateNumber,
              }),
            },
          });
        }

        return estimate;
      });

      response.json({
        estimate: serializeEstimate(approvedEstimate),
      });
    })
  );

  estimatesRouter.post(
    "/:id/new-version",
    requireRoles(...ESTIMATE_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const actor = request.auth?.user;

      if (!actor) {
        throw new HttpError(401, "Authentication required.");
      }

      const { id } = estimateIdParamsSchema.parse(request.params);
      const sourceEstimate = await prismaClient.estimate.findUnique({
        where: { id },
        select: estimateDetailSelect,
      });

      if (!sourceEstimate) {
        throw new HttpError(404, "Estimate not found.");
      }

      assertJobReadAccess(actor, sourceEstimate.job);

      const newEstimate = await prismaClient.$transaction(async (tx) => {
        const latestEstimate = await tx.estimate.findFirst({
          where: {
            jobId: sourceEstimate.jobId,
          },
          orderBy: [{ version: "desc" }],
          select: {
            version: true,
          },
        });

        const nextVersion = (latestEstimate?.version ?? 0) + 1;
        const nextEstimateNumber = buildEstimateNumber(sourceEstimate.job.jobNumber, nextVersion);
        const supersededDrafts = await tx.estimate.findMany({
          where: {
            jobId: sourceEstimate.jobId,
            status: "draft",
          },
          select: {
            id: true,
            estimateNumber: true,
          },
        });

        if (supersededDrafts.length) {
          await tx.estimate.updateMany({
            where: {
              id: {
                in: supersededDrafts.map((estimate) => estimate.id),
              },
            },
            data: {
              status: "superseded",
            },
          });
        }

        const estimate = await tx.estimate.create({
          data: {
            jobId: sourceEstimate.jobId,
            estimateNumber: nextEstimateNumber,
            version: nextVersion,
            status: "draft",
            laborAmount: sourceEstimate.laborAmount,
            partsAmount: sourceEstimate.partsAmount,
            paintAmount: sourceEstimate.paintAmount,
            otherAmount: sourceEstimate.otherAmount,
            totalAmount: sourceEstimate.totalAmount,
            summary: sourceEstimate.summary,
            createdById: actor.id,
          },
          select: estimateDetailSelect,
        });

        await tx.activityLog.create({
          data: {
            jobId: estimate.jobId,
            userId: actor.id,
            action: "estimate.version_created",
            entityType: "estimate",
            entityId: estimate.id,
            metadata: buildEstimateCreatedMetadata({
              estimateId: estimate.id,
              estimateNumber: estimate.estimateNumber,
              version: estimate.version,
              status: estimate.status,
              totalAmount: estimate.totalAmount.toString(),
            }),
          },
        });

        for (const supersededDraft of supersededDrafts) {
          await tx.activityLog.create({
            data: {
              jobId: estimate.jobId,
              userId: actor.id,
              action: "estimate.superseded",
              entityType: "estimate",
              entityId: supersededDraft.id,
              metadata: buildEstimateSupersededMetadata({
                estimateId: supersededDraft.id,
                estimateNumber: supersededDraft.estimateNumber,
                replacementEstimateId: estimate.id,
                replacementEstimateNumber: estimate.estimateNumber,
              }),
            },
          });
        }

        return estimate;
      });

      response.status(201).json({
        estimate: serializeEstimate(newEstimate),
      });
    })
  );

  return estimatesRouter;
}
