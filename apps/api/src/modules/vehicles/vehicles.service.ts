import type { Prisma, PrismaClient, Role } from "@prisma/client";
import { HttpError } from "../../common/errors/http-error";

export const VEHICLE_WRITE_ROLES: Role[] = ["owner", "manager", "front_desk", "estimator"];

export const vehicleDetailSelect = {
  id: true,
  customerId: true,
  year: true,
  make: true,
  model: true,
  trim: true,
  color: true,
  vin: true,
  plateNumber: true,
  insuranceCompany: true,
  claimNumber: true,
  createdAt: true,
  updatedAt: true,
  customer: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
    },
  },
} satisfies Prisma.VehicleSelect;

export function serializeVehicle(vehicle: {
  id: string;
  customerId: string;
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  color: string | null;
  vin: string | null;
  plateNumber: string | null;
  insuranceCompany: string | null;
  claimNumber: string | null;
  createdAt: Date;
  updatedAt: Date;
  customer?: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string | null;
  };
}) {
  return {
    ...vehicle,
    createdAt: vehicle.createdAt.toISOString(),
    updatedAt: vehicle.updatedAt.toISOString(),
  };
}

export async function assertVehicleExists(prismaClient: Pick<PrismaClient, "vehicle">, id: string) {
  const vehicle = await prismaClient.vehicle.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!vehicle) {
    throw new HttpError(404, "Vehicle not found.");
  }
}

export async function assertVehicleCustomerExists(
  prismaClient: Pick<PrismaClient, "customer">,
  customerId: string
) {
  const customer = await prismaClient.customer.findUnique({
    where: { id: customerId },
    select: { id: true },
  });

  if (!customer) {
    throw new HttpError(404, "Customer not found.");
  }
}
