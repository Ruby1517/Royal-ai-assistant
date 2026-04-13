import type { Prisma, PrismaClient, Role } from "@prisma/client";
import { HttpError } from "../../common/errors/http-error";

export const CUSTOMER_WRITE_ROLES: Role[] = ["owner", "manager", "front_desk", "estimator"];

export const customerSummarySelect = {
  id: true,
  firstName: true,
  lastName: true,
  phone: true,
  email: true,
  preferredContactMethod: true,
  address: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      vehicles: true,
    },
  },
} satisfies Prisma.CustomerSelect;

export const customerDetailSelect = {
  id: true,
  firstName: true,
  lastName: true,
  phone: true,
  email: true,
  preferredContactMethod: true,
  address: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  vehicles: {
    select: {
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
    },
    orderBy: [{ createdAt: "desc" }],
  },
} satisfies Prisma.CustomerSelect;

export function buildCustomerSearchWhere(search?: string): Prisma.CustomerWhereInput | undefined {
  if (!search) {
    return undefined;
  }

  const tokens = search
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return undefined;
  }

  return {
    AND: tokens.map((token) => ({
      OR: [
        { firstName: { contains: token, mode: "insensitive" } },
        { lastName: { contains: token, mode: "insensitive" } },
        { phone: { contains: token, mode: "insensitive" } },
        { email: { contains: token, mode: "insensitive" } },
      ],
    })),
  };
}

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
}) {
  return {
    ...vehicle,
    createdAt: vehicle.createdAt.toISOString(),
    updatedAt: vehicle.updatedAt.toISOString(),
  };
}

export function serializeCustomer(customer: {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  preferredContactMethod: string;
  address: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: {
    vehicles: number;
  };
  vehicles?: Array<{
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
  }>;
}) {
  return {
    ...customer,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
    vehicles: customer.vehicles?.map(serializeVehicle),
    vehicleCount: customer._count?.vehicles,
  };
}

export async function assertCustomerExists(
  prismaClient: Pick<PrismaClient, "customer">,
  id: string
) {
  const customer = await prismaClient.customer.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!customer) {
    throw new HttpError(404, "Customer not found.");
  }
}
