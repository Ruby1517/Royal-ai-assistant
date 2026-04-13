"use client";

import { useAuth } from "@/components/shared/auth-provider";
import {
  type JobMediaItem,
  type MediaCategory,
  deleteJobMedia,
  listJobMedia,
  listJobMediaReadUrls,
  presignMediaUpload,
  registerJobMedia,
} from "@/lib/api/jobs";
import { canDeleteJobMedia, canUploadJobMedia } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useState } from "react";

const categoryOptions: Array<{ value: MediaCategory; label: string }> = [
  { value: "damage_photo", label: "Damage photo" },
  { value: "progress_photo", label: "Progress photo" },
  { value: "estimate_doc", label: "Estimate document" },
  { value: "invoice_doc", label: "Invoice document" },
  { value: "pickup_photo", label: "Pickup photo" },
];

const technicianCategoryOptions = categoryOptions.filter(
  (option) => option.value === "progress_photo"
);
const SUPPORTED_MEDIA_FILE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_MEDIA_FILE_SIZE_BYTES = 10 * 1024 * 1024;

type JobMediaSectionProps = {
  jobId: string;
  assignedTechnicianId: string | null;
};

export function JobMediaSection({ jobId, assignedTechnicianId }: JobMediaSectionProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState<MediaCategory>("damage_photo");
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const categoryFieldId = useId();
  const fileFieldId = useId();
  const captionFieldId = useId();

  const isAssignedTechnician = user?.role === "technician" && assignedTechnicianId === user.id;
  const canUpload =
    canUploadJobMedia(user?.role) && (user?.role !== "technician" || isAssignedTechnician);
  const canDelete = canDeleteJobMedia(user?.role);
  const availableCategories = useMemo(
    () => (user?.role === "technician" ? technicianCategoryOptions : categoryOptions),
    [user?.role]
  );

  useEffect(() => {
    if (!availableCategories.some((option) => option.value === category)) {
      setCategory(availableCategories[0]?.value ?? "progress_photo");
    }
  }, [availableCategories, category]);

  const mediaQuery = useQuery({
    queryKey: ["job-media", jobId],
    queryFn: () => listJobMedia(jobId),
  });
  const mediaReadUrlsQuery = useQuery({
    queryKey: ["job-media-read-urls", jobId, false],
    queryFn: () => listJobMediaReadUrls(jobId, { imagesOnly: false }),
    enabled: Boolean(mediaQuery.data?.media.length),
    gcTime: 60_000,
    refetchOnMount: "always",
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new Error("Select a file to upload.");
      }

      if (!SUPPORTED_MEDIA_FILE_TYPES.has(file.type)) {
        throw new Error("Unsupported file type. Upload a JPG, PNG, WEBP, or PDF file.");
      }

      if (file.size > MAX_MEDIA_FILE_SIZE_BYTES) {
        throw new Error("Files must be 10 MB or smaller.");
      }

      setStatusText("Requesting upload URL...");

      const presignedUpload = await presignMediaUpload({
        jobId,
        fileName: file.name,
        fileType: file.type as "image/jpeg" | "image/png" | "image/webp" | "application/pdf",
        fileSize: file.size,
        category,
      });

      setStatusText("Uploading file to storage...");

      const uploadResponse = await fetch(presignedUpload.uploadUrl, {
        method: presignedUpload.method,
        headers: presignedUpload.headers,
        body: file,
      });

      if (!uploadResponse.ok) {
        throw new Error("File upload failed.");
      }

      setStatusText("Registering uploaded file...");

      await registerJobMedia(jobId, {
        fileKey: presignedUpload.fileKey,
        fileType: file.type as "image/jpeg" | "image/png" | "image/webp" | "application/pdf",
        category,
        caption: caption.trim() || undefined,
      });
    },
    onSuccess: async () => {
      setFile(null);
      setCaption("");
      setCategory(availableCategories[0]?.value ?? "progress_photo");
      setStatusText(null);
      setError(null);
      setFileInputKey((current) => current + 1);
      await queryClient.invalidateQueries({ queryKey: ["job-media", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-media-read-urls", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
    },
    onError: (uploadError) => {
      setStatusText(null);
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (mediaId: string) => deleteJobMedia(mediaId),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ["job-media", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
    },
    onError: (deleteError) => {
      setError(deleteError instanceof Error ? deleteError.message : "Media could not be deleted.");
    },
  });

  const mediaReadUrlMap = useMemo(
    () =>
      new Map(
        (mediaReadUrlsQuery.data?.items ?? []).map((item) => [
          item.mediaId,
          { readUrl: item.readUrl, expiresAt: item.expiresAt },
        ])
      ),
    [mediaReadUrlsQuery.data]
  );

  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <h3 className="text-2xl font-semibold text-slate-950">Media</h3>
      <p className="mt-2 text-sm text-slate-600">
        Upload damage photos, progress photos, and supporting files for this job.
      </p>

      {canUpload ? (
        <form
          className="mt-6 grid gap-4 rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            void uploadMutation.mutateAsync();
          }}
        >
          <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
            <div>
              <label
                className="mb-2 block text-sm font-medium text-slate-700"
                htmlFor={categoryFieldId}
              >
                Category
              </label>
              <select
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                id={categoryFieldId}
                onChange={(event) => setCategory(event.target.value as MediaCategory)}
                value={category}
              >
                {availableCategories.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className="mb-2 block text-sm font-medium text-slate-700"
                htmlFor={fileFieldId}
              >
                File
              </label>
              <input
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 file:mr-4 file:rounded-full file:border-0 file:bg-slate-950 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
                id={fileFieldId}
                key={fileInputKey}
                onChange={(event) => {
                  const nextFile = event.target.files?.[0] ?? null;
                  setFile(nextFile);
                  setError(null);
                }}
                type="file"
              />
            </div>
          </div>

          <div>
            <label
              className="mb-2 block text-sm font-medium text-slate-700"
              htmlFor={captionFieldId}
            >
              Caption
            </label>
            <input
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-royal-500"
              id={captionFieldId}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Optional note about this file"
              value={caption}
            />
          </div>

          {statusText ? <p className="text-sm text-slate-600">{statusText}</p> : null}
          {error ? (
            <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </p>
          ) : null}

          <p className="text-xs text-slate-500">
            Supported types: JPG, PNG, WEBP, PDF. The current MVP assumes files up to 10 MB.
          </p>

          <button
            className="w-fit rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
            disabled={!file || uploadMutation.isPending}
            type="submit"
          >
            {uploadMutation.isPending ? "Uploading..." : "Upload media"}
          </button>
        </form>
      ) : (
        <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Your role can view media, but upload access is limited for this job.
        </p>
      )}

      <div className="mt-6 space-y-4">
        {mediaReadUrlsQuery.isError ? (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            {mediaReadUrlsQuery.error instanceof Error
              ? mediaReadUrlsQuery.error.message
              : "Temporary media links could not be loaded."}
          </p>
        ) : null}
        {mediaQuery.isLoading ? (
          <p className="text-sm text-slate-600">Loading media...</p>
        ) : mediaQuery.isError ? (
          <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {mediaQuery.error instanceof Error
              ? mediaQuery.error.message
              : "Media could not be loaded."}
          </p>
        ) : mediaQuery.data?.media.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {mediaQuery.data.media.map((media) => (
              <MediaCard
                canDelete={canDelete}
                deletePending={deleteMutation.isPending}
                key={media.id}
                media={media}
                readUrl={mediaReadUrlMap.get(media.id)?.readUrl}
                onDelete={async () => {
                  await deleteMutation.mutateAsync(media.id);
                }}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
            No media uploaded yet.
          </p>
        )}
      </div>
    </div>
  );
}

function MediaCard({
  media,
  readUrl,
  canDelete,
  deletePending,
  onDelete,
}: {
  media: JobMediaItem;
  readUrl?: string;
  canDelete: boolean;
  deletePending: boolean;
  onDelete: () => Promise<void>;
}) {
  const isImage = media.fileType.startsWith("image/");

  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-slate-200 bg-slate-50">
      {isImage && readUrl ? (
        <img
          alt={media.caption || media.category.replaceAll("_", " ")}
          className="h-52 w-full object-cover"
          src={readUrl}
        />
      ) : readUrl ? (
        <div className="flex h-52 items-center justify-center bg-slate-100 px-4 text-center text-sm text-slate-500">
          <a
            className="font-medium text-royal-700 underline"
            href={readUrl}
            rel="noreferrer"
            target="_blank"
          >
            Open file
          </a>
        </div>
      ) : (
        <div className="flex h-52 items-center justify-center bg-slate-100 px-4 text-center text-sm text-slate-500">
          File preview unavailable
        </div>
      )}

      <div className="space-y-2 p-4">
        <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
          {media.category.replaceAll("_", " ")}
        </p>
        <p className="text-sm font-medium text-slate-950">
          {media.caption || "No caption provided"}
        </p>
        <p className="text-sm text-slate-500">
          {media.uploadedBy?.fullName ?? "System"} · {new Date(media.createdAt).toLocaleString()}
        </p>
        {canDelete ? (
          <button
            className="rounded-full border border-rose-200 px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50"
            disabled={deletePending}
            onClick={() => {
              void onDelete();
            }}
            type="button"
          >
            {deletePending ? "Deleting..." : "Delete"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
