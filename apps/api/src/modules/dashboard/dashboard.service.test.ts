import { describe, expect, it } from "vitest";
import {
  DASHBOARD_JOB_STATUS_ORDER,
  buildDailySummary,
  buildDelayedJobReasons,
  buildDelayedJobsWhere,
  normalizeJobsByStatus,
} from "./dashboard.service";

describe("dashboard service helpers", () => {
  it("normalizes grouped job status counts with zeros for missing statuses", () => {
    const result = normalizeJobsByStatus([
      { status: "new_lead", _count: { _all: 3 } },
      { status: "waiting_parts", _count: { _all: 2 } },
      { status: "closed", _count: { _all: 1 } },
    ]);

    expect(result).toHaveLength(DASHBOARD_JOB_STATUS_ORDER.length);
    expect(result.find((entry) => entry.status === "new_lead")?.count).toBe(3);
    expect(result.find((entry) => entry.status === "in_repair")?.count).toBe(0);
  });

  it("builds delayed job reasons from explicit risk rules", () => {
    const now = new Date("2026-04-12T12:00:00.000Z");

    const reasons = buildDelayedJobReasons(
      {
        status: "waiting_parts",
        etaDate: new Date("2026-04-10T00:00:00.000Z"),
        updatedAt: new Date("2026-04-01T12:00:00.000Z"),
      },
      { now }
    );

    expect(reasons).toEqual(
      expect.arrayContaining(["eta_passed", "waiting_parts_stale"])
    );
  });

  it("keeps no-recent-activity risk scoped to explicit statuses", () => {
    const now = new Date("2026-04-12T12:00:00.000Z");

    expect(
      buildDelayedJobReasons(
        {
          status: "waiting_parts",
          etaDate: null,
          updatedAt: new Date("2026-04-06T12:00:00.000Z"),
        },
        { now }
      )
    ).toEqual(expect.arrayContaining(["waiting_parts_stale"]));

    expect(
      buildDelayedJobReasons(
        {
          status: "closed",
          etaDate: new Date("2026-04-01T00:00:00.000Z"),
          updatedAt: new Date("2026-04-01T12:00:00.000Z"),
        },
        { now }
      )
    ).toEqual([]);
  });

  it("builds delayed job where filters with explicit risk branches", () => {
    const where = buildDelayedJobsWhere({
      now: new Date("2026-04-12T12:00:00.000Z"),
    });

    expect(where).toMatchObject({
      status: { not: "closed" },
      OR: expect.arrayContaining([
        expect.objectContaining({
          etaDate: expect.any(Object),
        }),
        expect.objectContaining({
          status: "waiting_approval",
        }),
        expect.objectContaining({
          status: "waiting_parts",
        }),
      ]),
    });
  });

  it("builds a concise rule-based daily summary", () => {
    const summary = buildDailySummary({
      summary: {
        recentWindowDays: 7,
        generatedAt: "2026-04-12T12:00:00.000Z",
        kpis: {
          newLeads: 2,
          activeJobs: 11,
          delayedJobs: 3,
          waitingApprovalJobs: 2,
          waitingPartsJobs: 5,
          overdueTasks: 4,
          draftEstimates: 2,
          approvedEstimates: 7,
          outboundMessagesRecent: 9,
        },
      },
      delayedJobs: {
        jobs: [{ jobNumber: "RAC-2026-ABCD1234", reasons: ["eta_passed"] }],
      },
      overdueTasks: {
        tasks: [{ title: "Call customer" }],
      },
      jobsByStatus: {
        statuses: [
          { status: "waiting_parts", count: 5 },
          { status: "in_repair", count: 4 },
        ],
      },
      workload: {
        users: [
          {
            fullName: "Alex Manager",
            delayedAssignedJobs: 2,
            overdueAssignedTasks: 1,
            activeAssignedJobs: 6,
          },
        ],
      },
    });

    expect(summary.headline).toContain("3 delayed jobs");
    expect(summary.highlights.length).toBeGreaterThan(0);
    expect(summary.recommendedActions.length).toBeGreaterThan(0);
  });
});
