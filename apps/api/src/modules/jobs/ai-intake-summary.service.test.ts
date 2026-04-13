import { describe, expect, it } from "vitest";
import { requireRoles } from "../../common/guards/authorize";
import {
  AI_INTAKE_SUMMARY_TRIGGER_ROLES,
  aiIntakeSummaryOutputSchema,
} from "./ai-intake-summary.schemas";
import {
  AI_INTAKE_SUMMARY_AGENT_NAME,
  AI_READ_ROLES,
  buildAiRunFailureOutput,
  buildAiRunInputPayload,
  buildQueuedAiJobPayload,
  normalizeAiIntakeSummaryOutput,
  serializeAiQueueJob,
  serializeAiRun,
} from "./ai-intake-summary.service";

describe("ai intake summary helpers", () => {
  it("accepts valid structured AI output and normalizes duplicate values", () => {
    const result = aiIntakeSummaryOutputSchema.safeParse({
      narrativeSummary: " Front-end collision damage with likely hood involvement. ",
      severitySuggestion: "moderate",
      affectedAreasSuggestion: ["front_bumper", "hood", "hood"],
      missingInfo: ["Need rear photo", "Need rear photo"],
      confidenceNotes: " Draft only. ",
    });

    expect(result.success).toBe(true);

    if (!result.success) {
      throw new Error("Expected valid AI intake summary output.");
    }

    expect(normalizeAiIntakeSummaryOutput(result.data)).toEqual({
      narrativeSummary: "Front-end collision damage with likely hood involvement.",
      severitySuggestion: "moderate",
      affectedAreasSuggestion: ["front_bumper", "hood"],
      missingInfo: ["Need rear photo"],
      confidenceNotes: "Draft only.",
    });
  });

  it("rejects malformed AI output", () => {
    const invalidSeverity = aiIntakeSummaryOutputSchema.safeParse({
      narrativeSummary: "Summary",
      severitySuggestion: "critical",
      affectedAreasSuggestion: ["front_bumper"],
      missingInfo: [],
      confidenceNotes: "Low confidence.",
    });

    const invalidAreas = aiIntakeSummaryOutputSchema.safeParse({
      narrativeSummary: "Summary",
      severitySuggestion: "unknown",
      affectedAreasSuggestion: ["other"],
      missingInfo: [],
      confidenceNotes: "Low confidence.",
    });

    expect(invalidSeverity.success).toBe(false);
    expect(invalidAreas.success).toBe(false);
  });

  it("uses least-privilege trigger roles while keeping read access broader", () => {
    const triggerMiddleware = requireRoles(...AI_INTAKE_SUMMARY_TRIGGER_ROLES);
    const readMiddleware = requireRoles(...AI_READ_ROLES);
    let triggerError: unknown;
    let readError: unknown;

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

    triggerMiddleware(
      technicianRequest,
      {} as never,
      ((error?: unknown) => {
        triggerError = error;
      }) as never
    );

    readMiddleware(
      technicianRequest,
      {} as never,
      ((error?: unknown) => {
        readError = error;
      }) as never
    );

    expect(triggerError).toMatchObject({ statusCode: 403 });
    expect(readError).toBeUndefined();
  });

  it("serializes queue jobs and ai runs without leaking internals", () => {
    expect(
      serializeAiQueueJob({
        id: "queue-job-1",
        status: "completed",
        failedReason: null,
        createdAt: new Date("2026-04-11T10:00:00.000Z"),
        processedAt: new Date("2026-04-11T10:00:10.000Z"),
      })
    ).toEqual({
      id: "queue-job-1",
      status: "completed",
      failedReason: null,
      createdAt: "2026-04-11T10:00:00.000Z",
      processedAt: "2026-04-11T10:00:10.000Z",
    });

    expect(
      serializeAiRun({
        id: "run-1",
        jobId: "job-1",
        agentName: AI_INTAKE_SUMMARY_AGENT_NAME,
        outputPayload: {
          narrativeSummary: "Draft summary",
        },
        status: "success",
        reviewRequired: true,
        createdAt: new Date("2026-04-11T10:05:00.000Z"),
      })
    ).toEqual({
      id: "run-1",
      jobId: "job-1",
      agentName: AI_INTAKE_SUMMARY_AGENT_NAME,
      outputPayload: {
        narrativeSummary: "Draft summary",
      },
      status: "success",
      reviewRequired: true,
      createdAt: "2026-04-11T10:05:00.000Z",
    });
  });

  it("builds queue and run payloads with safe metadata only", () => {
    expect(
      buildQueuedAiJobPayload({
        jobId: "job-1",
        requestedById: "user-1",
      })
    ).toEqual({
      type: "generate_intake_summary",
      jobId: "job-1",
      requestedById: "user-1",
    });

    expect(
      buildAiRunInputPayload({
        model: "gpt-4.1-mini",
        promptVersion: "week7_intake_summary_v1",
        jobId: "job-1",
        mediaCount: 4,
        usedImageUrls: false,
      })
    ).toEqual({
      model: "gpt-4.1-mini",
      promptVersion: "week7_intake_summary_v1",
      jobId: "job-1",
      mediaCount: 4,
      usedImageUrls: false,
    });

    expect(buildAiRunFailureOutput("Provider timeout")).toEqual({
      errorMessage: "Provider timeout",
    });
  });
});
