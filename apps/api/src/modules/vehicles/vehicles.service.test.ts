import { describe, expect, it } from "vitest";
import { requireRoles } from "../../common/guards/authorize";
import { createVehicleSchema } from "./vehicle.schemas";
import {
  VEHICLE_WRITE_ROLES,
  assertVehicleCustomerExists,
  assertVehicleExists,
} from "./vehicles.service";

describe("vehicles service helpers", () => {
  it("validates vehicle create payloads", () => {
    const result = createVehicleSchema.safeParse({
      customerId: "d290f1ee-6c54-4b01-90e6-d701748f0851",
      year: 2022,
      make: "Toyota",
      model: "Camry",
    });

    expect(result.success).toBe(true);

    const invalidResult = createVehicleSchema.safeParse({
      customerId: "not-a-uuid",
    });

    expect(invalidResult.success).toBe(false);

    const blankVehicleResult = createVehicleSchema.safeParse({
      customerId: "d290f1ee-6c54-4b01-90e6-d701748f0851",
    });

    expect(blankVehicleResult.success).toBe(false);
  });

  it("rejects vehicle creation when the customer does not exist", async () => {
    await expect(
      assertVehicleCustomerExists(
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
    });
  });

  it("rejects updates for missing vehicles", async () => {
    await expect(
      assertVehicleExists(
        {
          vehicle: {
            findUnique: async () => null,
          },
        } as never,
        "d290f1ee-6c54-4b01-90e6-d701748f0851"
      )
    ).rejects.toMatchObject({
      statusCode: 404,
      message: "Vehicle not found.",
    });
  });

  it("uses least-privilege write roles for vehicle mutations", () => {
    const middleware = requireRoles(...VEHICLE_WRITE_ROLES);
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
