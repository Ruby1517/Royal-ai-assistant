import { describe, expect, it } from "vitest";
import { requireRoles } from "../../common/guards/authorize";
import { getSignedReadUrlExpiresAt } from "../../services/s3/storage";
import { assertJobReadAccess } from "../jobs/jobs.service";
import {
  AI_SUPPORTED_IMAGE_FILE_TYPES,
  JOB_MEDIA_READ_ROLES,
  assertReadableMediaFileKey,
  buildSignedMediaReadPayload,
  isSupportedAiImageFileType,
} from "./media-read.service";

describe("media read helpers", () => {
  it("allows job-media read roles while still relying on job-level access checks", () => {
    const readMiddleware = requireRoles(...JOB_MEDIA_READ_ROLES);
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

    readMiddleware(
      technicianRequest,
      {} as never,
      ((error?: unknown) => {
        readError = error;
      }) as never
    );

    expect(readError).toBeUndefined();
    expect(() =>
      assertJobReadAccess(
        {
          id: "tech-1",
          role: "technician",
        },
        {
          assignedTechnicianId: "tech-2",
        }
      )
    ).toThrowError("You do not have access to this job.");
  });

  it("builds temporary signed media payloads without extra bucket internals", () => {
    expect(
      buildSignedMediaReadPayload({
        mediaId: "media-1",
        fileType: "image/jpeg",
        category: "damage_photo",
        readUrl: "https://example.com/signed",
        expiresAt: new Date("2026-04-11T18:00:00.000Z"),
      })
    ).toEqual({
      mediaId: "media-1",
      fileType: "image/jpeg",
      category: "damage_photo",
      readUrl: "https://example.com/signed",
      expiresAt: "2026-04-11T18:00:00.000Z",
    });
  });

  it("rejects suspicious media file keys", () => {
    expect(() =>
      assertReadableMediaFileKey("royal-auto/jobs/job-1/damage_photo/file.jpg")
    ).not.toThrow();
    expect(() => assertReadableMediaFileKey("../file.jpg")).toThrowError("Invalid media file key.");
    expect(() => assertReadableMediaFileKey("/file.jpg")).toThrowError("Invalid media file key.");
    expect(() => assertReadableMediaFileKey("bad\\file.jpg")).toThrowError(
      "Invalid media file key."
    );
  });

  it("filters AI image support to image-only file types", () => {
    expect(AI_SUPPORTED_IMAGE_FILE_TYPES.has("image/jpeg")).toBe(true);
    expect(isSupportedAiImageFileType("image/png")).toBe(true);
    expect(isSupportedAiImageFileType("application/pdf")).toBe(false);
  });

  it("uses a short-lived signed read URL expiry by default", () => {
    const expiresInMs = getSignedReadUrlExpiresAt().getTime() - Date.now();

    expect(expiresInMs).toBeGreaterThanOrEqual(295_000);
    expect(expiresInMs).toBeLessThanOrEqual(305_000);
  });
});
