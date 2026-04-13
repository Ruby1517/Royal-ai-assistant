import { describe, expect, it } from "vitest";
import { HttpError } from "../../common/errors/http-error";
import { createEstimateSchema, updateEstimateSchema } from "./estimate.schemas";
import {
  ESTIMATE_APPROVE_ROLES,
  ESTIMATE_READ_ROLES,
  ESTIMATE_WRITE_ROLES,
  assertEstimateEditable,
  buildEstimateNumber,
  buildEstimatePrefillSummary,
  calculateEstimateTotals,
} from "./estimates.service";

describe("estimates service helpers", () => {
  it("creates and updates valid estimate payloads", () => {
    expect(
      createEstimateSchema.parse({
        laborAmount: 125.25,
        partsAmount: 80,
        paintAmount: 25,
        otherAmount: 10.5,
        summary: "Front-end repair estimate",
      })
    ).toMatchObject({
      laborAmount: 125.25,
      partsAmount: 80,
      paintAmount: 25,
      otherAmount: 10.5,
    });

    expect(
      updateEstimateSchema.parse({
        summary: "Updated estimate notes",
      })
    ).toMatchObject({
      summary: "Updated estimate notes",
    });
  });

  it("rejects negative amounts and non-mutating updates", () => {
    expect(() =>
      createEstimateSchema.parse({
        laborAmount: -1,
      })
    ).toThrow();

    expect(() => updateEstimateSchema.parse({})).toThrow();
  });

  it("calculates totals on the server and builds estimate numbers", () => {
    expect(
      calculateEstimateTotals({
        laborAmount: 100.1,
        partsAmount: 200.2,
        paintAmount: 50.3,
        otherAmount: 10.4,
      })
    ).toEqual({
      laborAmount: "100.10",
      partsAmount: "200.20",
      paintAmount: "50.30",
      otherAmount: "10.40",
      totalAmount: "361.00",
    });

    expect(buildEstimateNumber("RAC-2026-ABCD1234", 3)).toBe("RAC-2026-ABCD1234-EST-V03");
  });

  it("blocks edits to non-draft estimates and uses least-privilege roles", () => {
    expect(() => assertEstimateEditable("approved")).toThrow(HttpError);
    expect(() => assertEstimateEditable("superseded")).toThrow(HttpError);
    expect(() => assertEstimateEditable("draft")).not.toThrow();

    expect(ESTIMATE_READ_ROLES).toEqual([
      "owner",
      "manager",
      "front_desk",
      "estimator",
      "technician",
    ]);
    expect(ESTIMATE_WRITE_ROLES).toEqual(["owner", "manager", "estimator"]);
    expect(ESTIMATE_APPROVE_ROLES).toEqual(["owner", "manager", "estimator"]);
  });

  it("builds a simple prefill summary from existing job context", () => {
    expect(
      buildEstimatePrefillSummary({
        intakeNotes: "Front bumper impact.",
        damageReportHumanSummary: "Visible hood and bumper damage.",
        aiNarrativeSummary: "AI suggests moderate front-end collision damage.",
      })
    ).toContain("Intake notes:");

    expect(
      buildEstimatePrefillSummary({
        intakeNotes: null,
        damageReportHumanSummary: null,
        aiNarrativeSummary: null,
      })
    ).toBeNull();
  });
});
