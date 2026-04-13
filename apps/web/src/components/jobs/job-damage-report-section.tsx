"use client";

import { useAuth } from "@/components/shared/auth-provider";
import {
  type DamageArea,
  type DamageSeverity,
  approveJobDamageReport,
  getJobDamageReport,
  listJobMedia,
  listJobMediaReadUrls,
  upsertJobDamageReport,
} from "@/lib/api/jobs";
import { canApproveDamageReports, canManageDamageReports } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

const damageSeverityOptions: Array<{ value: DamageSeverity; label: string }> = [
  { value: "minor", label: "Minor" },
  { value: "moderate", label: "Moderate" },
  { value: "severe", label: "Severe" },
];

const damageAreaOptions: Array<{ value: DamageArea; label: string }> = [
  { value: "front_bumper", label: "Front bumper" },
  { value: "rear_bumper", label: "Rear bumper" },
  { value: "hood", label: "Hood" },
  { value: "trunk", label: "Trunk" },
  { value: "roof", label: "Roof" },
  { value: "windshield", label: "Windshield" },
  { value: "left_fender", label: "Left fender" },
  { value: "right_fender", label: "Right fender" },
  { value: "left_front_door", label: "Left front door" },
  { value: "right_front_door", label: "Right front door" },
  { value: "left_rear_door", label: "Left rear door" },
  { value: "right_rear_door", label: "Right rear door" },
  { value: "left_headlight", label: "Left headlight" },
  { value: "right_headlight", label: "Right headlight" },
  { value: "left_taillight", label: "Left taillight" },
  { value: "right_taillight", label: "Right taillight" },
  { value: "grille", label: "Grille" },
  { value: "quarter_panel", label: "Quarter panel" },
  { value: "mirror", label: "Mirror" },
  { value: "wheel", label: "Wheel" },
  { value: "other", label: "Other" },
];

type DamageReportFormState = {
  severity: DamageSeverity;
  areas: DamageArea[];
  otherText: string;
  humanSummary: string;
  estimatorNotes: string;
};

type JobDamageReportSectionProps = {
  jobId: string;
};

export function JobDamageReportSection({ jobId }: JobDamageReportSectionProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [formState, setFormState] = useState<DamageReportFormState>({
    severity: "moderate",
    areas: [],
    otherText: "",
    humanSummary: "",
    estimatorNotes: "",
  });
  const [localError, setLocalError] = useState<string | null>(null);
  const canEdit = canManageDamageReports(user?.role);
  const canApprove = canApproveDamageReports(user?.role);

  const damageReportQuery = useQuery({
    queryKey: ["job-damage-report", jobId],
    queryFn: () => getJobDamageReport(jobId),
  });
  const mediaQuery = useQuery({
    queryKey: ["job-media", jobId],
    queryFn: () => listJobMedia(jobId),
  });
  const mediaReadUrlsQuery = useQuery({
    queryKey: ["job-media-read-urls", jobId, true],
    queryFn: () => listJobMediaReadUrls(jobId, { imagesOnly: true }),
    enabled: Boolean(mediaQuery.data?.media.length),
    gcTime: 60_000,
    refetchOnMount: "always",
  });

  useEffect(() => {
    if (!damageReportQuery.data) {
      return;
    }

    const damageReport = damageReportQuery.data.damageReport;

    if (!damageReport) {
      setFormState({
        severity: "moderate",
        areas: [],
        otherText: "",
        humanSummary: "",
        estimatorNotes: "",
      });
      return;
    }

    setFormState({
      severity: damageReport.severity ?? "moderate",
      areas: damageReport.affectedAreas?.areas ?? [],
      otherText: damageReport.affectedAreas?.otherText ?? "",
      humanSummary: damageReport.humanSummary ?? "",
      estimatorNotes: damageReport.estimatorNotes ?? "",
    });
  }, [damageReportQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      upsertJobDamageReport(jobId, {
        severity: formState.severity,
        affectedAreas: {
          areas: formState.areas,
          otherText: formState.otherText.trim() || undefined,
        },
        humanSummary: formState.humanSummary.trim() || undefined,
        estimatorNotes: formState.estimatorNotes.trim() || undefined,
      }),
    onSuccess: async () => {
      setLocalError(null);
      await invalidateDamageReportQueries(queryClient, jobId);
    },
    onError: (error) => {
      setLocalError(error instanceof Error ? error.message : "Damage report could not be saved.");
    },
  });

  const approveMutation = useMutation({
    mutationFn: () => approveJobDamageReport(jobId),
    onSuccess: async () => {
      setLocalError(null);
      await invalidateDamageReportQueries(queryClient, jobId);
    },
    onError: (error) => {
      setLocalError(
        error instanceof Error ? error.message : "Damage report could not be approved."
      );
    },
  });

  const imageMedia = useMemo(
    () => mediaQuery.data?.media.filter((item) => item.fileType.startsWith("image/")) ?? [],
    [mediaQuery.data]
  );
  const mediaReadUrlMap = useMemo(
    () =>
      new Map((mediaReadUrlsQuery.data?.items ?? []).map((item) => [item.mediaId, item.readUrl])),
    [mediaReadUrlsQuery.data]
  );

  if (damageReportQuery.isLoading) {
    return (
      <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
        <h3 className="text-2xl font-semibold text-slate-950">Damage report</h3>
        <p className="mt-4 text-sm text-slate-600">Loading damage report...</p>
      </div>
    );
  }

  if (damageReportQuery.isError) {
    return (
      <div className="rounded-[2rem] border border-rose-200 bg-rose-50 p-6">
        <h3 className="text-2xl font-semibold text-slate-950">Damage report</h3>
        <p className="mt-4 text-sm text-rose-700">
          {damageReportQuery.error instanceof Error
            ? damageReportQuery.error.message
            : "Damage report could not be loaded."}
        </p>
      </div>
    );
  }

  const damageReport = damageReportQuery.data?.damageReport ?? null;
  const isApproved = Boolean(damageReport?.approvedAt);
  const approvalLabel = damageReport?.approvedAt
    ? `Approved by ${damageReport.approvedBy?.fullName ?? "Unknown"} on ${new Date(
        damageReport.approvedAt
      ).toLocaleString()}`
    : "Not approved";

  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-semibold text-slate-950">Damage report</h3>
          <p className="mt-2 text-sm text-slate-600">
            Document visible damage, estimator notes, and review status for this job.
          </p>
        </div>
        <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700">
          {approvalLabel}
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          {canEdit ? (
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                setLocalError(null);

                if (!formState.areas.length) {
                  setLocalError("Select at least one affected area.");
                  return;
                }

                if (formState.areas.includes("other") && !formState.otherText.trim()) {
                  setLocalError("Provide details when selecting Other.");
                  return;
                }

                void saveMutation.mutateAsync();
              }}
            >
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor="damage-report-severity"
                >
                  Severity
                </label>
                <select
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                  id="damage-report-severity"
                  onChange={(event) => {
                    setLocalError(null);
                    setFormState((current) => ({
                      ...current,
                      severity: event.target.value as DamageSeverity,
                    }));
                  }}
                  value={formState.severity}
                >
                  {damageSeverityOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset>
                <legend className="mb-2 block text-sm font-medium text-slate-700">
                  Affected areas
                </legend>
                <div className="grid gap-3 md:grid-cols-2">
                  {damageAreaOptions.map((option) => {
                    const checked = formState.areas.includes(option.value);

                    return (
                      <label
                        className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
                        key={option.value}
                      >
                        <input
                          checked={checked}
                          className="h-4 w-4 rounded border-slate-300"
                          onChange={(event) => {
                            setLocalError(null);
                            setFormState((current) => ({
                              ...current,
                              areas: event.target.checked
                                ? [...current.areas, option.value]
                                : current.areas.filter((area) => area !== option.value),
                              otherText:
                                !event.target.checked && option.value === "other"
                                  ? ""
                                  : current.otherText,
                            }));
                          }}
                          type="checkbox"
                        />
                        <span>{option.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {formState.areas.includes("other") ? (
                <div>
                  <label
                    className="mb-2 block text-sm font-medium text-slate-700"
                    htmlFor="damage-report-other-text"
                  >
                    Other area details
                  </label>
                  <input
                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                    id="damage-report-other-text"
                    onChange={(event) => {
                      setLocalError(null);
                      setFormState((current) => ({
                        ...current,
                        otherText: event.target.value,
                      }));
                    }}
                    placeholder="Optional detail for unusual damage locations"
                    value={formState.otherText}
                  />
                </div>
              ) : null}

              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor="damage-report-human-summary"
                >
                  Human summary
                </label>
                <textarea
                  className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                  id="damage-report-human-summary"
                  onChange={(event) => {
                    setLocalError(null);
                    setFormState((current) => ({
                      ...current,
                      humanSummary: event.target.value,
                    }));
                  }}
                  value={formState.humanSummary}
                />
              </div>

              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor="damage-report-estimator-notes"
                >
                  Estimator notes
                </label>
                <textarea
                  className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                  id="damage-report-estimator-notes"
                  onChange={(event) => {
                    setLocalError(null);
                    setFormState((current) => ({
                      ...current,
                      estimatorNotes: event.target.value,
                    }));
                  }}
                  value={formState.estimatorNotes}
                />
              </div>

              {damageReport?.aiSummary ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  AI summary: {damageReport.aiSummary}
                </div>
              ) : null}

              {localError ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {localError}
                </div>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <button
                  className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                  disabled={saveMutation.isPending}
                  type="submit"
                >
                  {saveMutation.isPending
                    ? "Saving..."
                    : damageReport
                      ? "Save damage report"
                      : "Create damage report"}
                </button>

                {canApprove && damageReport ? (
                  <button
                    className="rounded-full border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                    disabled={approveMutation.isPending || saveMutation.isPending || isApproved}
                    onClick={() => {
                      setLocalError(null);
                      void approveMutation.mutateAsync();
                    }}
                    type="button"
                  >
                    {approveMutation.isPending
                      ? "Approving..."
                      : isApproved
                        ? "Approved"
                        : "Approve report"}
                  </button>
                ) : null}
              </div>
            </form>
          ) : damageReport ? (
            <div className="space-y-4 text-sm text-slate-600">
              <p>
                Severity:{" "}
                <span className="font-medium text-slate-900">{damageReport.severity}</span>
              </p>
              <p>
                Affected areas:{" "}
                <span className="font-medium text-slate-900">
                  {damageReport.affectedAreas?.areas.map(formatLabel).join(", ") || "None"}
                </span>
              </p>
              {damageReport.affectedAreas?.otherText ? (
                <p>Other details: {damageReport.affectedAreas.otherText}</p>
              ) : null}
              <p>Human summary: {damageReport.humanSummary || "No summary recorded."}</p>
              <p>
                Estimator notes: {damageReport.estimatorNotes || "No estimator notes recorded."}
              </p>
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
              No damage report has been created yet.
            </p>
          )}
        </div>

        <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4">
          <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-700">
            Media context
          </h4>
          <p className="mt-2 text-sm text-slate-600">
            Review job photos while documenting visible damage.
          </p>

          <div className="mt-4 space-y-3">
            {mediaReadUrlsQuery.isError ? (
              <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                {mediaReadUrlsQuery.error instanceof Error
                  ? mediaReadUrlsQuery.error.message
                  : "Temporary media links could not be loaded."}
              </p>
            ) : null}
            {mediaQuery.isLoading ? (
              <p className="text-sm text-slate-600">Loading job photos...</p>
            ) : mediaQuery.isError ? (
              <p className="text-sm text-rose-700">
                {mediaQuery.error instanceof Error
                  ? mediaQuery.error.message
                  : "Job media could not be loaded."}
              </p>
            ) : imageMedia.length ? (
              imageMedia.slice(0, 6).map((media) => (
                <div
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                  key={media.id}
                >
                  {mediaReadUrlMap.get(media.id) ? (
                    <img
                      alt={media.caption || media.category.replaceAll("_", " ")}
                      className="h-28 w-full object-cover"
                      src={mediaReadUrlMap.get(media.id)}
                    />
                  ) : (
                    <div className="flex h-28 items-center justify-center text-sm text-slate-500">
                      Preview unavailable
                    </div>
                  )}
                  <div className="px-3 py-2 text-xs text-slate-500">
                    {media.caption || formatLabel(media.category)}
                  </div>
                </div>
              ))
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-4 text-sm text-slate-500">
                No uploaded job photos yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

async function invalidateDamageReportQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  jobId: string
) {
  await queryClient.invalidateQueries({ queryKey: ["job-damage-report", jobId] });
  await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
}
