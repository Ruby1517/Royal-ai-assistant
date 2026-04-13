import { describe, expect, it } from "vitest";
import { HttpError } from "../../common/errors/http-error";
import {
  assertCustomerHasEmailDestination,
  assertCustomerHasSmsDestination,
  assertMessageRetryable,
  buildQueuedMessageJobPayload,
  normalizeSendgridEventStatus,
  normalizeTwilioMessageStatus,
  shouldApplyMessageStatusTransition,
} from "./messages.service";

describe("messages service helpers", () => {
  it("builds a queue payload for outbound delivery", () => {
    expect(
      buildQueuedMessageJobPayload({
        messageId: "message-1",
        channel: "sms",
        requestedById: "user-1",
      })
    ).toEqual({
      type: "send_sms",
      messageId: "message-1",
      requestedById: "user-1",
      originalMessageId: null,
    });
  });

  it("normalizes Twilio delivery statuses", () => {
    expect(normalizeTwilioMessageStatus("sent")).toBe("sent");
    expect(normalizeTwilioMessageStatus("delivered")).toBe("delivered");
    expect(normalizeTwilioMessageStatus("undelivered")).toBe("failed");
  });

  it("normalizes SendGrid delivery events", () => {
    expect(normalizeSendgridEventStatus("processed")).toBe("processing");
    expect(normalizeSendgridEventStatus("delivered")).toBe("delivered");
    expect(normalizeSendgridEventStatus("bounce")).toBe("failed");
  });

  it("rejects missing customer destinations", () => {
    expect(() => assertCustomerHasSmsDestination("")).toThrow(HttpError);
    expect(() => assertCustomerHasEmailDestination(null)).toThrow(HttpError);
  });

  it("allows retry only for failed outbound messages", () => {
    expect(() => assertMessageRetryable("failed", "outbound")).not.toThrow();
    expect(() => assertMessageRetryable("sent", "outbound")).toThrow(HttpError);
    expect(() => assertMessageRetryable("failed", "inbound")).toThrow(HttpError);
  });

  it("prevents webhook status regression after terminal delivery states", () => {
    expect(shouldApplyMessageStatusTransition("queued", "processing")).toBe(true);
    expect(shouldApplyMessageStatusTransition("sent", "delivered")).toBe(true);
    expect(shouldApplyMessageStatusTransition("delivered", "processing")).toBe(false);
    expect(shouldApplyMessageStatusTransition("failed", "processing")).toBe(false);
    expect(shouldApplyMessageStatusTransition("failed", "delivered")).toBe(true);
  });
});
