import { describe, expect, it, vi } from "vitest";
import { runSendEmailJob } from "./send-email.job";

describe("runSendEmailJob", () => {
  it("updates message and job records on success", async () => {
    const prismaClient = {
      jobRecord: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      message: {
        findUnique: vi.fn().mockResolvedValue({
          id: "message-1",
          jobId: "job-1",
          customer: {
            email: "customer@example.com",
          },
          subject: "Repair update",
          body: "Your repair is on schedule.",
        }),
        update: vi.fn().mockResolvedValue(undefined),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue(undefined),
      },
      $transaction: vi
        .fn()
        .mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
          callback({
            message: { update: prismaClient.message.update },
            jobRecord: { update: prismaClient.jobRecord.update },
            activityLog: { create: prismaClient.activityLog.create },
          })
        ),
    };
    const sendEmailProvider = vi.fn().mockResolvedValue({
      providerMessageId: "SG123",
    });

    await runSendEmailJob(
      "queue-1",
      { messageId: "message-1" },
      {
        prismaClient: prismaClient as never,
        sendEmailProvider,
      }
    );

    expect(sendEmailProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "customer@example.com",
        subject: "Repair update",
        text: "Your repair is on schedule.",
      })
    );
    expect(prismaClient.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "sent",
          providerMessageId: "SG123",
        }),
      })
    );
  });

  it("marks only the queue record as failed when the message no longer exists", async () => {
    const prismaClient = {
      jobRecord: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      message: {
        findUnique: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockResolvedValue(undefined),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue(undefined),
      },
      $transaction: vi
        .fn()
        .mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
          callback({
            message: { update: prismaClient.message.update },
            jobRecord: { update: prismaClient.jobRecord.update },
            activityLog: { create: prismaClient.activityLog.create },
          })
        ),
    };

    await expect(
      runSendEmailJob(
        "queue-1",
        { messageId: "missing-message" },
        {
          prismaClient: prismaClient as never,
          sendEmailProvider: vi.fn(),
        }
      )
    ).rejects.toThrow("could not be resolved");

    expect(prismaClient.message.update).not.toHaveBeenCalled();
    expect(prismaClient.jobRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "failed",
        }),
      })
    );
  });

  it("does not resend an email that is already sent", async () => {
    const prismaClient = {
      jobRecord: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      message: {
        findUnique: vi.fn().mockResolvedValue({
          id: "message-1",
          jobId: "job-1",
          status: "sent",
          providerMessageId: "SG123",
          customer: {
            email: "customer@example.com",
          },
          subject: "Repair update",
          body: "Your repair is on schedule.",
        }),
        update: vi.fn().mockResolvedValue(undefined),
      },
      $transaction: vi.fn(),
    };
    const sendEmailProvider = vi.fn();

    await runSendEmailJob(
      "queue-1",
      { messageId: "message-1" },
      {
        prismaClient: prismaClient as never,
        sendEmailProvider,
      }
    );

    expect(sendEmailProvider).not.toHaveBeenCalled();
    expect(prismaClient.jobRecord.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "completed",
        }),
      })
    );
  });
});
