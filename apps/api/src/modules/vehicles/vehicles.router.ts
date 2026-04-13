import type { PrismaClient, Role } from "@prisma/client";
import { type RequestHandler, Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import { createVehicleSchema, updateVehicleSchema, vehicleIdParamsSchema } from "./vehicle.schemas";
import {
  VEHICLE_WRITE_ROLES,
  assertVehicleCustomerExists,
  assertVehicleExists,
  serializeVehicle,
  vehicleDetailSelect,
} from "./vehicles.service";

type VehiclesRouterDependencies = {
  prismaClient?: Pick<PrismaClient, "customer" | "vehicle">;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
};

export function createVehiclesRouter(dependencies: VehiclesRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const vehiclesRouter = Router();

  vehiclesRouter.use(authMiddleware);

  vehiclesRouter.post(
    "/",
    roleGuard(...VEHICLE_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const input = createVehicleSchema.parse(request.body);
      await assertVehicleCustomerExists(prismaClient, input.customerId);

      const vehicle = await prismaClient.vehicle.create({
        data: input,
        select: vehicleDetailSelect,
      });

      response.status(201).json({
        vehicle: serializeVehicle(vehicle),
      });
    })
  );

  vehiclesRouter.get(
    "/:id",
    asyncHandler(async (request, response) => {
      const { id } = vehicleIdParamsSchema.parse(request.params);
      const vehicle = await prismaClient.vehicle.findUnique({
        where: { id },
        select: vehicleDetailSelect,
      });

      if (!vehicle) {
        throw new HttpError(404, "Vehicle not found.");
      }

      response.json({
        vehicle: serializeVehicle(vehicle),
      });
    })
  );

  vehiclesRouter.patch(
    "/:id",
    roleGuard(...VEHICLE_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const { id } = vehicleIdParamsSchema.parse(request.params);
      const input = updateVehicleSchema.parse(request.body);
      await assertVehicleExists(prismaClient, id);

      const vehicle = await prismaClient.vehicle.update({
        where: { id },
        data: input,
        select: vehicleDetailSelect,
      });

      response.json({
        vehicle: serializeVehicle(vehicle),
      });
    })
  );

  return vehiclesRouter;
}

export const vehiclesRouter = createVehiclesRouter();
