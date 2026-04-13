import { describe, expect, it } from "vitest";
import { requireRoles } from "../../common/guards/authorize";
import { upsertDamageReportSchema } from "./damage-report.schemas";
import {
  DAMAGE_REPORT_APPROVE_ROLES,
  DAMAGE_REPORT_WRITE_ROLES,
  buildDamageReportApprovedMetadata,
  buildDamageReportCreatedMetadata,
  buildDamageReportUpdateMetadata,
  serializeDamageReport,
} from "./damage-report.service";

describe("damage report helpers", () => {
  it("accepts valid create and update payloads", () => {
    const result = upsertDamageReportSchema.safeParse({
      severity: "moderate",
      affectedAreas: {
        areas: ["front_bumper", "hood", "other"],
        otherText: "Driver side apron",
      },
      humanSummary: "Visible front-end collision damage.",
      estimatorNotes: "Inspect left headlight mounts after teardown.",
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid severity and malformed affected areas", () => {
    const invalidSeverity = upsertDamageReportSchema.safeParse({
      severity: "catastrophic",
      affectedAreas: {
        areas: ["front_bumper"],
      },
    });
    const invalidAreas = upsertDamageReportSchema.safeParse({
      severity: "minor",
      affectedAreas: {
        areas: ["front_bumper", "front_bumper"],
      },
    });
    const missingOtherText = upsertDamageReportSchema.safeParse({
      severity: "minor",
      affectedAreas: {
        areas: ["other"],
      },
    });
    const strayOtherText = upsertDamageReportSchema.safeParse({
      severity: "minor",
      affectedAreas: {
        areas: ["hood"],
        otherText: "Unexpected text",
      },
    });

    expect(invalidSeverity.success).toBe(false);
    expect(invalidAreas.success).toBe(false);
    expect(missingOtherText.success).toBe(false);
    expect(strayOtherText.success).toBe(false);
  });

  it("uses least-privilege write and approval roles", () => {
    const writeMiddleware = requireRoles(...DAMAGE_REPORT_WRITE_ROLES);
    const approveMiddleware = requireRoles(...DAMAGE_REPORT_APPROVE_ROLES);
    let writeError: unknown;
    let approveError: unknown;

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

    approveMiddleware(
      technicianRequest,
      {} as never,
      ((error?: unknown) => {
        approveError = error;
      }) as never
    );

    expect(writeError).toMatchObject({ statusCode: 403 });
    expect(approveError).toMatchObject({ statusCode: 403 });
  });

  it("builds timeline metadata for create, update, and approval actions", () => {
    expect(
      buildDamageReportCreatedMetadata({
        severity: "severe",
        affectedAreas: {
          areas: ["front_bumper", "grille"],
        },
      })
    ).toEqual({
      severity: "severe",
      affectedAreas: {
        areas: ["front_bumper", "grille"],
      },
    });

    expect(
      buildDamageReportUpdateMetadata(
        {
          severity: "minor",
          affectedAreas: { areas: ["front_bumper"] },
          humanSummary: "Small scrape.",
          estimatorNotes: null,
          approvedAt: new Date("2026-04-10T15:00:00.000Z"),
        },
        {
          severity: "moderate",
          affectedAreas: { areas: ["front_bumper", "hood"] },
          humanSummary: "Bumper and hood damage.",
          estimatorNotes: "Check alignment.",
          approvedAt: null,
        }
      )
    ).toMatchObject({
      severity: { from: "minor", to: "moderate" },
      humanSummary: { from: "Small scrape.", to: "Bumper and hood damage." },
      estimatorNotes: { from: null, to: "Check alignment." },
      approvalReset: true,
    });

    expect(
      buildDamageReportApprovedMetadata({
        approvedById: "user-1",
        approvedAt: new Date("2026-04-10T16:00:00.000Z"),
      })
    ).toEqual({
      approvedById: "user-1",
      approvedAt: "2026-04-10T16:00:00.000Z",
    });
  });

  it("serializes damage report timestamps for API responses", () => {
    expect(
      serializeDamageReport({
        id: "report-1",
        jobId: "job-1",
        severity: "moderate",
        affectedAreas: { areas: ["hood"] },
        humanSummary: "Visible hood damage.",
        aiSummary: null,
        estimatorNotes: null,
        approvedById: "user-1",
        approvedAt: new Date("2026-04-10T17:00:00.000Z"),
        createdAt: new Date("2026-04-10T15:00:00.000Z"),
        updatedAt: new Date("2026-04-10T16:00:00.000Z"),
        approvedBy: {
          id: "user-1",
          fullName: "Estimator",
          role: "estimator",
        },
      })
    ).toMatchObject({
      id: "report-1",
      jobId: "job-1",
      severity: "moderate",
      approvedAt: "2026-04-10T17:00:00.000Z",
      createdAt: "2026-04-10T15:00:00.000Z",
      updatedAt: "2026-04-10T16:00:00.000Z",
    });
  });
});
