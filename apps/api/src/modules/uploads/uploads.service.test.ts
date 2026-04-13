import { describe, expect, it } from "vitest";
import { requireRoles } from "../../common/guards/authorize";
import { presignUploadSchema } from "./uploads.schemas";
import {
  JOB_MEDIA_UPLOAD_ROLES,
  MEDIA_DELETE_ROLES,
  assertJobMediaUploadAccess,
  assertMediaKeyMatchesJob,
  buildJobMediaKey,
  sanitizeUploadFileName,
} from "./uploads.service";

describe("uploads service helpers", () => {
  it("sanitizes file names and builds safe S3 keys", () => {
    expect(sanitizeUploadFileName("Front Bumper Damage!!.JPG")).toBe("front-bumper-damage");

    expect(
      buildJobMediaKey({
        jobId: "job-1",
        category: "damage_photo",
        fileName: "Front Bumper Damage!!.JPG",
        fileType: "image/jpeg",
        now: new Date("2026-04-10T19:45:00.000Z"),
        suffix: "abc12345",
      })
    ).toBe(
      "royal-auto/jobs/job-1/damage_photo/2026-04-10T19-45-00-000Z-abc12345-front-bumper-damage.jpg"
    );
  });

  it("validates media keys against the job and category prefix", () => {
    expect(() =>
      assertMediaKeyMatchesJob({
        jobId: "job-1",
        category: "damage_photo",
        fileKey: "royal-auto/jobs/job-1/damage_photo/file.jpg",
      })
    ).not.toThrow();

    expect(() =>
      assertMediaKeyMatchesJob({
        jobId: "job-1",
        category: "damage_photo",
        fileKey: "royal-auto/jobs/job-2/damage_photo/file.jpg",
      })
    ).toThrowError("Uploaded file key does not match the selected job and category.");
  });

  it("rejects suspicious file key paths", () => {
    expect(() =>
      assertMediaKeyMatchesJob({
        jobId: "job-1",
        category: "damage_photo",
        fileKey: "royal-auto/jobs/job-1/damage_photo/../file.jpg",
      })
    ).toThrowError("Uploaded file key does not match the selected job and category.");

    expect(() =>
      assertMediaKeyMatchesJob({
        jobId: "job-1",
        category: "damage_photo",
        fileKey: "royal-auto/jobs/job-1/damage_photo\\file.jpg",
      })
    ).toThrowError("Uploaded file key does not match the selected job and category.");
  });

  it("limits technician uploads to assigned jobs and progress photos", () => {
    expect(() =>
      assertJobMediaUploadAccess(
        { id: "tech-1", role: "technician" },
        { assignedTechnicianId: "tech-1" },
        "progress_photo"
      )
    ).not.toThrow();

    expect(() =>
      assertJobMediaUploadAccess(
        { id: "tech-1", role: "technician" },
        { assignedTechnicianId: "tech-2" },
        "progress_photo"
      )
    ).toThrowError("You can only upload media to jobs assigned to you.");

    expect(() =>
      assertJobMediaUploadAccess(
        { id: "tech-1", role: "technician" },
        { assignedTechnicianId: "tech-1" },
        "damage_photo"
      )
    ).toThrowError("Technicians can only upload progress photos.");
  });

  it("rejects unsupported mime types during presign validation", () => {
    const result = presignUploadSchema.safeParse({
      jobId: "d290f1ee-6c54-4b01-90e6-d701748f0851",
      fileName: "damage-photo.gif",
      fileType: "image/gif",
      fileSize: 2048,
      category: "damage_photo",
    });

    expect(result.success).toBe(false);
  });

  it("uses least-privilege media upload and delete roles", () => {
    const uploadGuard = requireRoles(...JOB_MEDIA_UPLOAD_ROLES);
    const deleteGuard = requireRoles(...MEDIA_DELETE_ROLES);
    let uploadError: unknown;
    let deleteError: unknown;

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

    uploadGuard(
      technicianRequest,
      {} as never,
      ((error?: unknown) => {
        uploadError = error;
      }) as never
    );

    deleteGuard(
      technicianRequest,
      {} as never,
      ((error?: unknown) => {
        deleteError = error;
      }) as never
    );

    expect(uploadError).toBeUndefined();
    expect(deleteError).toMatchObject({ statusCode: 403 });
  });
});
