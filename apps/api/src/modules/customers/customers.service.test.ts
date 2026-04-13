import { describe, expect, it } from "vitest";
import type { HttpError } from "../../common/errors/http-error";
import { requireRoles } from "../../common/guards/authorize";
import { createCustomerSchema } from "./customer.schemas";
import {
  CUSTOMER_WRITE_ROLES,
  assertCustomerExists,
  buildCustomerSearchWhere,
} from "./customers.service";

describe("customers service helpers", () => {
  it("builds a tokenized search filter for customer listing", () => {
    expect(buildCustomerSearchWhere("Avery 555")).toEqual({
      AND: [
        {
          OR: [
            { firstName: { contains: "Avery", mode: "insensitive" } },
            { lastName: { contains: "Avery", mode: "insensitive" } },
            { phone: { contains: "Avery", mode: "insensitive" } },
            { email: { contains: "Avery", mode: "insensitive" } },
          ],
        },
        {
          OR: [
            { firstName: { contains: "555", mode: "insensitive" } },
            { lastName: { contains: "555", mode: "insensitive" } },
            { phone: { contains: "555", mode: "insensitive" } },
            { email: { contains: "555", mode: "insensitive" } },
          ],
        },
      ],
    });
  });

  it("validates customer create payloads", () => {
    const result = createCustomerSchema.safeParse({
      firstName: "Avery",
      lastName: "Stone",
      phone: "5551112222",
      preferredContactMethod: "sms",
    });

    expect(result.success).toBe(true);

    const invalidResult = createCustomerSchema.safeParse({
      firstName: "Avery",
    });

    expect(invalidResult.success).toBe(false);
  });

  it("throws not found when updating or attaching to a missing customer", async () => {
    await expect(
      assertCustomerExists(
        {
          customer: {
            findUnique: async () => null,
          },
        } as never,
        "d290f1ee-6c54-4b01-90e6-d701748f0851"
      )
    ).rejects.toMatchObject({
      statusCode: 404,
      message: "Customer not found.",
    } satisfies Partial<HttpError>);
  });

  it("uses least-privilege write roles for customer mutations", () => {
    const middleware = requireRoles(...CUSTOMER_WRITE_ROLES);
    let errorFromNext: unknown;

    middleware(
      {
        auth: {
          token: "token",
          user: {
            id: "user-1",
            email: "tech@example.com",
            fullName: "Technician",
            role: "technician",
            isActive: true,
          },
        },
      } as never,
      {} as never,
      ((error?: unknown) => {
        errorFromNext = error;
      }) as never
    );

    expect(errorFromNext).toMatchObject({
      statusCode: 403,
      message: "You do not have access to this resource.",
    });
  });
});
