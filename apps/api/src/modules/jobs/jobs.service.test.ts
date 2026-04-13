import { describe, expect, it } from "vitest";
import { requireRoles } from "../../common/guards/authorize";
import { createJobSchema } from "./job.schemas";
import {
  JOB_ASSIGN_ROLES,
  JOB_WRITE_ROLES,
  assertAssignableUser,
  assertCustomerVehicleMatch,
  assertJobReadAccess,
  assertJobStatusAccess,
  buildAssignmentMetadata,
  buildJobCreatedMetadata,
  buildJobListWhere,
  buildJobUpdateMetadata,
  buildStatusMetadata,
  generateJobNumber,
  validateJobStatusTransition,
} from "./jobs.service";

describe("jobs service helpers", () => {
  it("validates job creation payloads and generates a stable job number", () => {
    const result = createJobSchema.safeParse({
      customerId: "d290f1ee-6c54-4b01-90e6-d701748f0851",
      vehicleId: "f4c6f61f-0d8e-4f64-8ca3-b0ce3f4d92f1",
      priority: "high",
      source: "walk_in",
      status: "new_lead",
    });

    expect(result.success).toBe(true);
    expect(
      generateJobNumber(
        "d290f1ee-6c54-4b01-90e6-d701748f0851",
        new Date("2026-04-10T12:00:00.000Z")
      )
    ).toBe("RAC-2026-D290F1EE");
  });

  it("rejects job creation when the vehicle does not belong to the customer", async () => {
    await expect(
      assertCustomerVehicleMatch(
        {
          customer: {
            findUnique: async ({ where }: { where: { id: string } }) =>
              where.id === "customer-1" ? ({ id: "customer-1" } as const) : null,
          },
          vehicle: {
            findUnique: async () => ({ id: "vehicle-1", customerId: "customer-2" }),
          },
        } as never,
        "customer-1",
        "vehicle-1"
      )
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "Vehicle must belong to the selected customer.",
    });
  });

  it("builds list filters including relational search", () => {
    expect(
      buildJobListWhere({
        actorRole: "manager",
        actorUserId: "user-1",
        status: "scheduled",
        priority: "urgent",
        assignedTechnicianId: "tech-1",
        search: "RAC-2026 Camry",
      })
    ).toEqual({
      AND: [
        {
          status: "scheduled",
          priority: "urgent",
          assignedTechnicianId: "tech-1",
        },
        {
          OR: [
            { jobNumber: { contains: "RAC-2026", mode: "insensitive" } },
            { customer: { firstName: { contains: "RAC-2026", mode: "insensitive" } } },
            { customer: { lastName: { contains: "RAC-2026", mode: "insensitive" } } },
            { customer: { phone: { contains: "RAC-2026", mode: "insensitive" } } },
            { vehicle: { plateNumber: { contains: "RAC-2026", mode: "insensitive" } } },
            { vehicle: { make: { contains: "RAC-2026", mode: "insensitive" } } },
            { vehicle: { model: { contains: "RAC-2026", mode: "insensitive" } } },
          ],
        },
        {
          OR: [
            { jobNumber: { contains: "Camry", mode: "insensitive" } },
            { customer: { firstName: { contains: "Camry", mode: "insensitive" } } },
            { customer: { lastName: { contains: "Camry", mode: "insensitive" } } },
            { customer: { phone: { contains: "Camry", mode: "insensitive" } } },
            { vehicle: { plateNumber: { contains: "Camry", mode: "insensitive" } } },
            { vehicle: { make: { contains: "Camry", mode: "insensitive" } } },
            { vehicle: { model: { contains: "Camry", mode: "insensitive" } } },
          ],
        },
      ],
    });
  });

  it("blocks invalid status transitions and technician status escalation", () => {
    expect(() => validateJobStatusTransition("closed", "in_repair")).toThrowError(
      "Closed jobs cannot be reopened in the MVP workflow."
    );

    expect(() =>
      assertJobStatusAccess(
        { id: "tech-1", role: "technician" },
        { assignedTechnicianId: "tech-2" },
        "in_repair"
      )
    ).toThrowError("You can only update statuses for jobs assigned to you.");

    expect(() =>
      assertJobStatusAccess(
        { id: "tech-1", role: "technician" },
        { assignedTechnicianId: "tech-1" },
        "closed"
      )
    ).toThrowError("Technicians cannot close jobs.");
  });

  it("validates assignee role compatibility", async () => {
    await expect(
      assertAssignableUser(
        {
          user: {
            findUnique: async () => ({
              id: "user-1",
              fullName: "Front Desk",
              role: "front_desk",
              isActive: true,
            }),
          },
        } as never,
        "user-1",
        "technician"
      )
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "Assigned technician must be an active technician, manager, or owner.",
    });
  });

  it("uses least-privilege write and assignment roles", () => {
    const writeMiddleware = requireRoles(...JOB_WRITE_ROLES);
    const assignMiddleware = requireRoles(...JOB_ASSIGN_ROLES);
    let writeError: unknown;
    let assignError: unknown;

    const technicianRequest = {
      auth: {
        token: "token",
        user: {
          id: "tech-1",
          email: "tech@example.com",
          fullName: "Tech",
          role: "technician",
          isActive: true,
        },
      },
    } as never;

    writeMiddleware(
      technicianRequest,
      {} as never,
      ((error?: unknown) => {
        writeError = error;
      }) as never
    );

    assignMiddleware(
      technicianRequest,
      {} as never,
      ((error?: unknown) => {
        assignError = error;
      }) as never
    );

    expect(writeError).toMatchObject({ statusCode: 403 });
    expect(assignError).toMatchObject({ statusCode: 403 });
  });

  it("limits technician read access to assigned jobs", () => {
    expect(() =>
      assertJobReadAccess({ id: "tech-1", role: "technician" }, { assignedTechnicianId: "tech-2" })
    ).toThrowError("You do not have access to this job.");

    expect(() =>
      assertJobReadAccess({ id: "manager-1", role: "manager" }, { assignedTechnicianId: null })
    ).not.toThrow();
  });

  it("builds timeline metadata for key job actions", () => {
    expect(
      buildJobCreatedMetadata({
        jobNumber: "RAC-2026-D290F1EE",
        customerId: "customer-1",
        vehicleId: "vehicle-1",
        status: "new_lead",
        priority: "normal",
        source: "website",
      })
    ).toMatchObject({
      jobNumber: "RAC-2026-D290F1EE",
      customerId: "customer-1",
      vehicleId: "vehicle-1",
      status: "new_lead",
    });

    expect(
      buildStatusMetadata({
        previousStatus: "scheduled",
        nextStatus: "in_repair",
      })
    ).toEqual({
      status: {
        from: "scheduled",
        to: "in_repair",
      },
    });

    expect(
      buildAssignmentMetadata({
        previousEstimatorId: null,
        nextEstimatorId: "estimator-1",
        previousTechnicianId: "tech-1",
        nextTechnicianId: "tech-2",
      })
    ).toEqual({
      assignedEstimatorId: {
        from: null,
        to: "estimator-1",
      },
      assignedTechnicianId: {
        from: "tech-1",
        to: "tech-2",
      },
    });
  });

  it("only includes changed fields in job update metadata", () => {
    expect(
      buildJobUpdateMetadata(
        {
          priority: "normal",
          source: "website",
          intakeNotes: "Front bumper damage",
          scheduledAt: new Date("2026-04-10T15:00:00.000Z"),
          etaDate: new Date("2026-04-14T00:00:00.000Z"),
          actualCompletionDate: null,
        },
        {
          priority: "high",
          source: "website",
          intakeNotes: "Front bumper and headlight damage",
          scheduledAt: new Date("2026-04-10T15:00:00.000Z"),
          etaDate: new Date("2026-04-16T00:00:00.000Z"),
          actualCompletionDate: null,
        }
      )
    ).toEqual({
      priority: {
        from: "normal",
        to: "high",
      },
      intakeNotes: {
        from: "Front bumper damage",
        to: "Front bumper and headlight damage",
      },
      etaDate: {
        from: "2026-04-14T00:00:00.000Z",
        to: "2026-04-16T00:00:00.000Z",
      },
    });
  });
});
