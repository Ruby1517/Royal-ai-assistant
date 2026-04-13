import { describe, expect, it, vi } from "vitest";
import { runSendSmsJob } from "./send-sms.job";

describe("runSendSmsJob", () => {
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
            phone: "+15551234567",
          },
          body: "Vehicle update",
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
    const sendSmsProvider = vi.fn().mockResolvedValue({
      providerMessageId: "SM123",
    });

    await runSendSmsJob(
      "queue-1",
      { messageId: "message-1" },
      {
        prismaClient: prismaClient as never,
        sendSmsProvider,
      }
    );

    expect(sendSmsProvider).toHaveBeenCalledWith({
      to: "+15551234567",
      body: "Vehicle update",
    });
    expect(prismaClient.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "sent",
          providerMessageId: "SM123",
        }),
      })
    );
  });

  it("marks the message as failed when the provider throws", async () => {
    const prismaClient = {
      jobRecord: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      message: {
        findUnique: vi.fn().mockResolvedValue({
          id: "message-1",
          jobId: "job-1",
          customer: {
            phone: "+15551234567",
          },
          body: "Vehicle update",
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

    await expect(
      runSendSmsJob(
        "queue-1",
        { messageId: "message-1" },
        {
          prismaClient: prismaClient as never,
          sendSmsProvider: vi.fn().mockRejectedValue(new Error("Twilio timeout")),
        }
      )
    ).rejects.toThrow("Twilio timeout");

    expect(prismaClient.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "failed",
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
      runSendSmsJob(
        "queue-1",
        { messageId: "missing-message" },
        {
          prismaClient: prismaClient as never,
          sendSmsProvider: vi.fn(),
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

  it("does not resend a message that is already sent", async () => {
    const prismaClient = {
      jobRecord: {
        update: vi.fn().mockResolvedValue(undefined),
      },
      message: {
        findUnique: vi.fn().mockResolvedValue({
          id: "message-1",
          jobId: "job-1",
          status: "sent",
          providerMessageId: "SM123",
          customer: {
            phone: "+15551234567",
          },
          body: "Vehicle update",
        }),
        update: vi.fn().mockResolvedValue(undefined),
      },
      $transaction: vi.fn(),
    };
    const sendSmsProvider = vi.fn();

    await runSendSmsJob(
      "queue-1",
      { messageId: "message-1" },
      {
        prismaClient: prismaClient as never,
        sendSmsProvider,
      }
    );

    expect(sendSmsProvider).not.toHaveBeenCalled();
    expect(prismaClient.jobRecord.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "completed",
        }),
      })
    );
  });
});
