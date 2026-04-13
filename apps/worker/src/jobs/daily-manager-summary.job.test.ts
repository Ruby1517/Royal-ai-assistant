import { describe, expect, it, vi } from "vitest";
import { runDailyManagerSummaryJob } from "./daily-manager-summary.job";

describe("daily-manager-summary.job", () => {
  it("stores a generated summary and completes the job record", async () => {
    const prismaClient = {
      jobRecord: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      job: {
        count: vi.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(2).mockResolvedValueOnce(4),
        groupBy: vi.fn().mockResolvedValue([{ status: "waiting_parts", _count: { _all: 5 } }]),
      },
      task: {
        count: vi.fn().mockResolvedValue(4),
        groupBy: vi.fn().mockResolvedValue([{ assignedToUserId: "user-1", _count: { _all: 2 } }]),
      },
      estimate: {
        count: vi.fn().mockResolvedValue(2),
      },
      user: {
        findMany: vi.fn().mockResolvedValue([{ id: "user-1", fullName: "Taylor Manager" }]),
      },
      dailyManagerSummary: {
        create: vi.fn().mockResolvedValue({ id: "summary-1" }),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue(undefined),
      },
      $transaction: vi.fn(async (callback: (tx: unknown) => Promise<void>) => {
        await callback({
          jobRecord: { update: prismaClient.jobRecord.update },
          activityLog: { create: prismaClient.activityLog.create },
        });
      }),
    } as const;

    await runDailyManagerSummaryJob(
      "queue-job-1",
      {
        source: "manual",
        jobRecordId: "job-record-1",
        requestedById: "manager-1",
      },
      {
        prismaClient: prismaClient as never,
      }
    );

    expect(prismaClient.dailyManagerSummary.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          headline: expect.stringContaining("delayed"),
          highlights: expect.any(Array),
          recommendedActions: expect.any(Array),
        }),
      })
    );
    expect(prismaClient.jobRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-record-1" },
        data: expect.objectContaining({
          status: "processing",
        }),
      })
    );
    expect(prismaClient.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "daily_summary.generated",
        }),
      })
    );
  });

  it("marks the job record as failed when summary generation throws", async () => {
    const prismaClient = {
      jobRecord: {
        create: vi.fn().mockResolvedValue({ id: "job-record-2" }),
        update: vi.fn().mockResolvedValue(undefined),
      },
      job: {
        count: vi.fn().mockRejectedValue(new Error("aggregation failed")),
        groupBy: vi.fn(),
      },
      task: {
        count: vi.fn(),
        groupBy: vi.fn(),
      },
      estimate: {
        count: vi.fn(),
      },
      user: {
        findMany: vi.fn(),
      },
      dailyManagerSummary: {
        create: vi.fn(),
      },
      activityLog: {
        create: vi.fn(),
      },
      $transaction: vi.fn(),
    } as const;

    await expect(
      runDailyManagerSummaryJob(
        "queue-job-2",
        {
          source: "scheduled",
        },
        {
          prismaClient: prismaClient as never,
        }
      )
    ).rejects.toThrow("aggregation failed");

    expect(prismaClient.jobRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          queue: "operations",
          jobName: "generate_daily_manager_summary",
          status: "processing",
        }),
      })
    );
    expect(prismaClient.jobRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "job-record-2" },
        data: expect.objectContaining({
          status: "failed",
          failedReason: "aggregation failed",
        }),
      })
    );
  });
});
