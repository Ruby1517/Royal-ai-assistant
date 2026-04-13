import type { PrismaClient, Role } from "@prisma/client";
import { type RequestHandler, Router } from "express";
import { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { prisma } from "../../db/prisma";
import {
  createCustomerSchema,
  customerIdParamsSchema,
  customerListQuerySchema,
  updateCustomerSchema,
} from "./customer.schemas";
import {
  CUSTOMER_WRITE_ROLES,
  assertCustomerExists,
  buildCustomerSearchWhere,
  customerDetailSelect,
  customerSummarySelect,
  serializeCustomer,
  serializeVehicle,
} from "./customers.service";

type CustomersRouterDependencies = {
  prismaClient?: Pick<PrismaClient, "customer">;
  authMiddleware?: RequestHandler;
  roleGuard?: (...roles: Role[]) => RequestHandler;
};

export function createCustomersRouter(dependencies: CustomersRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authMiddleware = dependencies.authMiddleware ?? requireAuth;
  const roleGuard = dependencies.roleGuard ?? requireRoles;
  const customersRouter = Router();

  customersRouter.use(authMiddleware);

  customersRouter.get(
    "/",
    asyncHandler(async (request, response) => {
      const { page, pageSize, search } = customerListQuerySchema.parse(request.query);
      const where = buildCustomerSearchWhere(search);
      const skip = (page - 1) * pageSize;

      const [customers, total] = await Promise.all([
        prismaClient.customer.findMany({
          where,
          skip,
          take: pageSize,
          orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
          select: customerSummarySelect,
        }),
        prismaClient.customer.count({ where }),
      ]);

      response.json({
        customers: customers.map(serializeCustomer),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      });
    })
  );

  customersRouter.post(
    "/",
    roleGuard(...CUSTOMER_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const input = createCustomerSchema.parse(request.body);
      const customer = await prismaClient.customer.create({
        data: input,
        select: customerDetailSelect,
      });

      response.status(201).json({
        customer: serializeCustomer(customer),
      });
    })
  );

  customersRouter.get(
    "/:id",
    asyncHandler(async (request, response) => {
      const { id } = customerIdParamsSchema.parse(request.params);
      const customer = await prismaClient.customer.findUnique({
        where: { id },
        select: customerDetailSelect,
      });

      if (!customer) {
        throw new HttpError(404, "Customer not found.");
      }

      response.json({
        customer: serializeCustomer(customer),
      });
    })
  );

  customersRouter.patch(
    "/:id",
    roleGuard(...CUSTOMER_WRITE_ROLES),
    asyncHandler(async (request, response) => {
      const { id } = customerIdParamsSchema.parse(request.params);
      const input = updateCustomerSchema.parse(request.body);
      await assertCustomerExists(prismaClient, id);

      const customer = await prismaClient.customer.update({
        where: { id },
        data: input,
        select: customerDetailSelect,
      });

      response.json({
        customer: serializeCustomer(customer),
      });
    })
  );

  customersRouter.get(
    "/:id/vehicles",
    asyncHandler(async (request, response) => {
      const { id } = customerIdParamsSchema.parse(request.params);
      const customer = await prismaClient.customer.findUnique({
        where: { id },
        select: {
          id: true,
          vehicles: {
            select: customerDetailSelect.vehicles.select,
            orderBy: [{ createdAt: "desc" }],
          },
        },
      });

      if (!customer) {
        throw new HttpError(404, "Customer not found.");
      }

      response.json({
        vehicles: customer.vehicles.map(serializeVehicle),
      });
    })
  );

  return customersRouter;
}

export const customersRouter = createCustomersRouter();
