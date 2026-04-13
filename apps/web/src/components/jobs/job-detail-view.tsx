"use client";

import { JobAiIntakeSummarySection } from "@/components/jobs/job-ai-intake-summary-section";
import { JobDamageReportSection } from "@/components/jobs/job-damage-report-section";
import { JobEstimatesSection } from "@/components/jobs/job-estimates-section";
import { JobMediaSection } from "@/components/jobs/job-media-section";
import { JobMessagingSection } from "@/components/jobs/job-messaging-section";
import { JobTasksSection } from "@/components/jobs/job-tasks-section";
import { useAuth } from "@/components/shared/auth-provider";
import {
  type JobDetail,
  type JobPriority,
  type JobSource,
  type JobStatus,
  assignJob,
  getJob,
  getJobOptions,
  getJobTimeline,
  updateJob,
  updateJobStatus,
} from "@/lib/api/jobs";
import { canAssignJobs, canManageJobs } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";

type JobDetailViewProps = {
  jobId: string;
};

type JobFormState = {
  priority: JobPriority;
  source: JobSource;
  intakeNotes: string;
  scheduledAt: string;
  etaDate: string;
  actualCompletionDate: string;
};

const statusOptions: JobStatus[] = [
  "new_lead",
  "scheduled",
  "vehicle_arrived",
  "inspection_complete",
  "estimate_prepared",
  "waiting_approval",
  "waiting_parts",
  "in_repair",
  "paint",
  "reassembly",
  "quality_check",
  "ready_for_pickup",
  "closed",
];

const priorityOptions: JobPriority[] = ["low", "normal", "high", "urgent"];
const sourceOptions: JobSource[] = ["website", "phone", "walk_in", "referral", "insurance"];

export function JobDetailView({ jobId }: JobDetailViewProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = canManageJobs(user?.role);
  const canAssign = canAssignJobs(user?.role);
  const jobQuery = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => getJob(jobId),
  });
  const timelineQuery = useQuery({
    queryKey: ["job-timeline", jobId],
    queryFn: () => getJobTimeline(jobId),
  });
  const optionsQuery = useQuery({
    queryKey: ["job-options"],
    queryFn: getJobOptions,
    enabled: canAssign,
  });

  const [metadataValues, setMetadataValues] = useState<JobFormState | null>(null);
  const [statusValue, setStatusValue] = useState<JobStatus>("new_lead");
  const [assignedEstimatorId, setAssignedEstimatorId] = useState("");
  const [assignedTechnicianId, setAssignedTechnicianId] = useState("");

  useEffect(() => {
    if (!jobQuery.data) {
      return;
    }

    const { job } = jobQuery.data;
    setMetadataValues(toMetadataState(job));
    setStatusValue(job.status);
    setAssignedEstimatorId(job.assignedEstimatorId ?? "");
    setAssignedTechnicianId(job.assignedTechnicianId ?? "");
  }, [jobQuery.data]);

  const updateJobMutation = useMutation({
    mutationFn: (input: Parameters<typeof updateJob>[1]) => updateJob(jobId, input),
    onSuccess: async () => {
      await invalidateJobQueries(queryClient, jobId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status: JobStatus) => updateJobStatus(jobId, { status }),
    onSuccess: async () => {
      await invalidateJobQueries(queryClient, jobId);
    },
  });

  const assignJobMutation = useMutation({
    mutationFn: (input: {
      assignedEstimatorId?: string | null;
      assignedTechnicianId?: string | null;
    }) => assignJob(jobId, input),
    onSuccess: async () => {
      await invalidateJobQueries(queryClient, jobId);
    },
  });

  if (jobQuery.isLoading) {
    return (
      <StatusCard title="Loading job" copy="Fetching job details, assignments, and timeline." />
    );
  }

  if (jobQuery.isError || !jobQuery.data) {
    return (
      <StatusCard
        title="Job unavailable"
        copy={
          jobQuery.error instanceof Error
            ? jobQuery.error.message
            : "This job could not be loaded. Check the identifier or try again."
        }
      />
    );
  }

  const { job } = jobQuery.data;
  const canUpdateStatus =
    user?.role === "owner" ||
    user?.role === "manager" ||
    user?.role === "front_desk" ||
    user?.role === "estimator" ||
    (user?.role === "technician" && job.assignedTechnicianId === user.id);

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.22em] text-royal-700">{job.jobNumber}</p>
            <h2 className="mt-2 text-3xl font-semibold text-slate-950">
              {[job.vehicle.year, job.vehicle.make, job.vehicle.model].filter(Boolean).join(" ") ||
                "Job detail"}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {job.customer.firstName} {job.customer.lastName} · {job.customer.phone}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-royal-700">
              {job.status.replaceAll("_", " ")}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700">
              {job.priority}
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section className="space-y-6">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
            <h3 className="text-2xl font-semibold text-slate-950">Linked records</h3>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <Link
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition hover:border-royal-300"
                href={`/customers/${job.customer.id}`}
              >
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Customer</p>
                <p className="mt-2 font-medium text-slate-950">
                  {job.customer.firstName} {job.customer.lastName}
                </p>
                <p className="mt-1 text-sm text-slate-500">{job.customer.phone}</p>
              </Link>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Vehicle</p>
                <p className="mt-2 font-medium text-slate-950">
                  {[job.vehicle.year, job.vehicle.make, job.vehicle.model]
                    .filter(Boolean)
                    .join(" ") || "Vehicle record"}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {job.vehicle.plateNumber || job.vehicle.vin || "No plate or VIN recorded"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
            <h3 className="text-2xl font-semibold text-slate-950">Job metadata</h3>
            <p className="mt-2 text-sm text-slate-600">
              Update intake details, scheduling, and completion dates.
            </p>

            {canEdit && metadataValues ? (
              <form
                className="mt-6 space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void updateJobMutation.mutateAsync({
                    priority: metadataValues.priority,
                    source: metadataValues.source,
                    intakeNotes: metadataValues.intakeNotes.trim() || undefined,
                    scheduledAt: metadataValues.scheduledAt || null,
                    etaDate: metadataValues.etaDate || null,
                    actualCompletionDate: metadataValues.actualCompletionDate || null,
                  });
                }}
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <SelectField
                    id="detail-job-priority"
                    label="Priority"
                    onChange={(value) =>
                      setMetadataValues((current) =>
                        current ? { ...current, priority: value as JobPriority } : current
                      )
                    }
                    options={priorityOptions.map((value) => ({ value, label: value }))}
                    value={metadataValues.priority}
                  />
                  <SelectField
                    id="detail-job-source"
                    label="Source"
                    onChange={(value) =>
                      setMetadataValues((current) =>
                        current ? { ...current, source: value as JobSource } : current
                      )
                    }
                    options={sourceOptions.map((value) => ({
                      value,
                      label: value.replace("_", " "),
                    }))}
                    value={metadataValues.source}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    id="detail-job-scheduled"
                    label="Scheduled at"
                    onChange={(value) =>
                      setMetadataValues((current) =>
                        current ? { ...current, scheduledAt: value } : current
                      )
                    }
                    type="datetime-local"
                    value={metadataValues.scheduledAt}
                  />
                  <Field
                    id="detail-job-eta"
                    label="ETA date"
                    onChange={(value) =>
                      setMetadataValues((current) =>
                        current ? { ...current, etaDate: value } : current
                      )
                    }
                    type="date"
                    value={metadataValues.etaDate}
                  />
                </div>

                <Field
                  id="detail-job-actual-completion"
                  label="Actual completion date"
                  onChange={(value) =>
                    setMetadataValues((current) =>
                      current ? { ...current, actualCompletionDate: value } : current
                    )
                  }
                  type="date"
                  value={metadataValues.actualCompletionDate}
                />

                <div>
                  <label
                    className="mb-2 block text-sm font-medium text-slate-700"
                    htmlFor="detail-job-intake-notes"
                  >
                    Intake notes
                  </label>
                  <textarea
                    className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                    id="detail-job-intake-notes"
                    onChange={(event) =>
                      setMetadataValues((current) =>
                        current ? { ...current, intakeNotes: event.target.value } : current
                      )
                    }
                    value={metadataValues.intakeNotes}
                  />
                </div>

                <MutationNotice mutation={updateJobMutation} />

                <button
                  className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                  disabled={updateJobMutation.isPending}
                  type="submit"
                >
                  {updateJobMutation.isPending ? "Saving..." : "Save job details"}
                </button>
              </form>
            ) : (
              <ReadOnlyDetails job={job} />
            )}
          </div>

          <JobAiIntakeSummarySection jobId={job.id} />

          <JobDamageReportSection jobId={job.id} />

          <JobEstimatesSection jobId={job.id} />

          <JobTasksSection jobId={job.id} />

          <JobMessagingSection
            customerEmail={job.customer.email}
            customerName={`${job.customer.firstName} ${job.customer.lastName}`}
            customerPhone={job.customer.phone}
            jobId={job.id}
          />

          <JobMediaSection assignedTechnicianId={job.assignedTechnicianId} jobId={job.id} />
        </section>

        <section className="space-y-6">
          <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
            <h3 className="text-2xl font-semibold text-slate-950">Status</h3>
            {canUpdateStatus ? (
              <form
                className="mt-5 space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void updateStatusMutation.mutateAsync(statusValue);
                }}
              >
                <SelectField
                  id="job-status"
                  label="Current status"
                  onChange={(value) => setStatusValue(value as JobStatus)}
                  options={statusOptions.map((value) => ({
                    value,
                    label: value.replaceAll("_", " "),
                  }))}
                  value={statusValue}
                />
                <MutationNotice mutation={updateStatusMutation} />
                <button
                  className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                  disabled={updateStatusMutation.isPending}
                  type="submit"
                >
                  {updateStatusMutation.isPending ? "Updating..." : "Update status"}
                </button>
              </form>
            ) : (
              <p className="mt-4 text-sm text-slate-600">
                Your role can view this job but cannot update its status.
              </p>
            )}
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
            <h3 className="text-2xl font-semibold text-slate-950">Assignments</h3>
            <div className="mt-4 space-y-2 text-sm text-slate-600">
              <p>
                Estimator:{" "}
                <span className="font-medium text-slate-900">
                  {job.assignedEstimator?.fullName ?? "Unassigned"}
                </span>
              </p>
              <p>
                Technician:{" "}
                <span className="font-medium text-slate-900">
                  {job.assignedTechnician?.fullName ?? "Unassigned"}
                </span>
              </p>
            </div>

            {canAssign ? (
              optionsQuery.isLoading ? (
                <p className="mt-4 text-sm text-slate-600">Loading assignment options...</p>
              ) : optionsQuery.isError || !optionsQuery.data ? (
                <p className="mt-4 text-sm text-rose-700">
                  {optionsQuery.error instanceof Error
                    ? optionsQuery.error.message
                    : "Assignment options could not be loaded."}
                </p>
              ) : (
                <form
                  className="mt-5 space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void assignJobMutation.mutateAsync({
                      assignedEstimatorId: assignedEstimatorId || null,
                      assignedTechnicianId: assignedTechnicianId || null,
                    });
                  }}
                >
                  <SelectField
                    id="job-detail-estimator"
                    label="Assigned estimator"
                    onChange={setAssignedEstimatorId}
                    options={[
                      { value: "", label: "Unassigned" },
                      ...optionsQuery.data.estimators.map((person) => ({
                        value: person.id,
                        label: `${person.fullName} · ${person.role.replace("_", " ")}`,
                      })),
                    ]}
                    value={assignedEstimatorId}
                  />
                  <SelectField
                    id="job-detail-technician"
                    label="Assigned technician"
                    onChange={setAssignedTechnicianId}
                    options={[
                      { value: "", label: "Unassigned" },
                      ...optionsQuery.data.technicians.map((person) => ({
                        value: person.id,
                        label: `${person.fullName} · ${person.role.replace("_", " ")}`,
                      })),
                    ]}
                    value={assignedTechnicianId}
                  />
                  <MutationNotice mutation={assignJobMutation} />
                  <button
                    className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                    disabled={assignJobMutation.isPending}
                    type="submit"
                  >
                    {assignJobMutation.isPending ? "Saving..." : "Save assignments"}
                  </button>
                </form>
              )
            ) : (
              <p className="mt-4 text-sm text-slate-600">
                Your role can view assignments but cannot change them.
              </p>
            )}
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
            <h3 className="text-2xl font-semibold text-slate-950">Timeline</h3>
            <div className="mt-5 space-y-3">
              {timelineQuery.isLoading ? (
                <p className="text-sm text-slate-600">Loading timeline...</p>
              ) : timelineQuery.isError ? (
                <p className="text-sm text-rose-700">
                  {timelineQuery.error instanceof Error
                    ? timelineQuery.error.message
                    : "Timeline could not be loaded."}
                </p>
              ) : timelineQuery.data?.timeline.length ? (
                timelineQuery.data.timeline.map((entry) => {
                  const metadataSummary = formatTimelineMetadata(entry.metadata);

                  return (
                    <div
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4"
                      key={entry.id}
                    >
                      <p className="text-sm font-medium text-slate-950">
                        {entry.action.replaceAll(".", " ").replaceAll("_", " ")}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {entry.user?.fullName ?? "System"} · {formatDateTime(entry.createdAt)}
                      </p>
                      {metadataSummary ? (
                        <p className="mt-2 text-sm text-slate-600">{metadataSummary}</p>
                      ) : null}
                    </div>
                  );
                })
              ) : (
                <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
                  No timeline entries yet.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={id}>
        {label}
      </label>
      <input
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={id}>
        {label}
      </label>
      <select
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {options.map((option) => (
          <option key={option.value || option.label} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function ReadOnlyDetails({ job }: { job: JobDetail }) {
  return (
    <div className="mt-6 space-y-3 text-sm text-slate-600">
      <p>Priority: {job.priority}</p>
      <p>Source: {job.source.replace("_", " ")}</p>
      <p>Scheduled at: {job.scheduledAt ? formatDateTime(job.scheduledAt) : "Not scheduled"}</p>
      <p>ETA date: {job.etaDate ? formatDate(job.etaDate) : "Not set"}</p>
      <p>
        Actual completion date:{" "}
        {job.actualCompletionDate ? formatDate(job.actualCompletionDate) : "Not set"}
      </p>
      <p>Intake notes: {job.intakeNotes || "No intake notes."}</p>
    </div>
  );
}

function MutationNotice({
  mutation,
}: {
  mutation: {
    isError: boolean;
    error: Error | null;
  };
}) {
  if (!mutation.isError) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {mutation.error?.message ?? "Request failed."}
    </div>
  );
}

function StatusCard({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
      <h2 className="text-2xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-3 text-slate-600">{copy}</p>
    </div>
  );
}

function toMetadataState(job: JobDetail): JobFormState {
  return {
    priority: job.priority,
    source: job.source,
    intakeNotes: job.intakeNotes ?? "",
    scheduledAt: toDateTimeLocalValue(job.scheduledAt),
    etaDate: toDateValue(job.etaDate),
    actualCompletionDate: toDateValue(job.actualCompletionDate),
  };
}

function toDateTimeLocalValue(value: string | null) {
  if (!value) {
    return "";
  }

  return value.slice(0, 16);
}

function toDateValue(value: string | null) {
  if (!value) {
    return "";
  }

  return value.slice(0, 10);
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString();
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString();
}

function formatTimelineMetadata(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return null;
  }

  const record = metadata as Record<string, unknown>;

  if (hasFromTo(record.status)) {
    return `Status: ${formatMetadataValue(record.status.from)} -> ${formatMetadataValue(record.status.to)}`;
  }

  if (typeof record.estimateNumber === "string" && typeof record.version === "number") {
    return `Estimate ${record.estimateNumber} version ${record.version} recorded.`;
  }

  if (typeof record.approvedAt === "string" && typeof record.estimateNumber === "string") {
    return `Estimate ${record.estimateNumber} approved on ${formatDateTime(record.approvedAt)}`;
  }

  if (typeof record.approvedAt === "string") {
    return `Damage report approved on ${formatDateTime(record.approvedAt)}`;
  }

  if (typeof record.replacementEstimateNumber === "string") {
    return `Superseded by ${record.replacementEstimateNumber}.`;
  }

  if (hasFromTo(record.severity)) {
    return `Severity: ${formatMetadataValue(record.severity.from)} -> ${formatMetadataValue(record.severity.to)}`;
  }

  const assignmentChanges = [
    hasFromTo(record.assignedEstimatorId)
      ? `Estimator: ${formatMetadataValue(record.assignedEstimatorId.from)} -> ${formatMetadataValue(record.assignedEstimatorId.to)}`
      : null,
    hasFromTo(record.assignedTechnicianId)
      ? `Technician: ${formatMetadataValue(record.assignedTechnicianId.from)} -> ${formatMetadataValue(record.assignedTechnicianId.to)}`
      : null,
  ].filter(Boolean);

  if (assignmentChanges.length) {
    return assignmentChanges.join(" | ");
  }

  const changedFields = Object.keys(record).filter((key) => hasFromTo(record[key]));

  if (changedFields.length) {
    return `Updated fields: ${changedFields.join(", ")}`;
  }

  if (typeof record.jobNumber === "string") {
    return `Created job ${record.jobNumber}`;
  }

  if (typeof record.severity === "string") {
    return `Damage report created with ${record.severity} severity.`;
  }

  if (record.agentName === "intake_summary") {
    return "AI intake summary draft generated for staff review.";
  }

  return null;
}

function hasFromTo(value: unknown): value is { from: unknown; to: unknown } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  return "from" in value && "to" in value;
}

function formatMetadataValue(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "Unassigned";
  }

  if (typeof value === "string") {
    return value.replaceAll("_", " ");
  }

  return String(value);
}

async function invalidateJobQueries(queryClient: ReturnType<typeof useQueryClient>, jobId: string) {
  await queryClient.invalidateQueries({ queryKey: ["job", jobId] });
  await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
  await queryClient.invalidateQueries({ queryKey: ["jobs"] });
}
