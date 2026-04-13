"use client";

import { JobCreateForm } from "@/components/jobs/job-create-form";
import { useAuth } from "@/components/shared/auth-provider";
import {
  type JobPriority,
  type JobStatus,
  createJob,
  getJobOptions,
  listJobs,
} from "@/lib/api/jobs";
import { canManageJobs } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

const statusOptions: Array<{ value: JobStatus | ""; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "new_lead", label: "new lead" },
  { value: "scheduled", label: "scheduled" },
  { value: "vehicle_arrived", label: "vehicle arrived" },
  { value: "inspection_complete", label: "inspection complete" },
  { value: "estimate_prepared", label: "estimate prepared" },
  { value: "waiting_approval", label: "waiting approval" },
  { value: "waiting_parts", label: "waiting parts" },
  { value: "in_repair", label: "in repair" },
  { value: "paint", label: "paint" },
  { value: "reassembly", label: "reassembly" },
  { value: "quality_check", label: "quality check" },
  { value: "ready_for_pickup", label: "ready for pickup" },
  { value: "closed", label: "closed" },
];

const priorityOptions: Array<{ value: JobPriority | ""; label: string }> = [
  { value: "", label: "All priorities" },
  { value: "low", label: "low" },
  { value: "normal", label: "normal" },
  { value: "high", label: "high" },
  { value: "urgent", label: "urgent" },
];

export function JobsWorkspace() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<JobStatus | "">("");
  const [priority, setPriority] = useState<JobPriority | "">("");
  const deferredSearch = useDeferredValue(search);
  const canWrite = canManageJobs(user?.role);
  const hasActiveFilters = Boolean(deferredSearch.trim() || status || priority);

  const jobsQuery = useQuery({
    queryKey: ["jobs", { page, search: deferredSearch, status, priority }],
    queryFn: () =>
      listJobs({
        page,
        pageSize: 8,
        search: deferredSearch,
        status: status || undefined,
        priority: priority || undefined,
      }),
  });

  const jobOptionsQuery = useQuery({
    queryKey: ["job-options"],
    queryFn: getJobOptions,
    enabled: canWrite,
  });

  const createJobMutation = useMutation({
    mutationFn: createJob,
    onSuccess: async () => {
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
  });

  return (
    <div className="grid gap-6">
      <section className="space-y-4">
        <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(140px,180px)_minmax(140px,180px)]">
            <div className="min-w-0 md:col-span-2 xl:col-span-1">
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="job-search">
                Search jobs
              </label>
              <input
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                id="job-search"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search by job number, customer, phone, plate, or vehicle"
                value={search}
              />
            </div>

            <FilterSelect
              id="job-status-filter"
              label="Status"
              onChange={(value) => {
                setStatus(value as JobStatus | "");
                setPage(1);
              }}
              options={statusOptions}
              value={status}
            />

            <FilterSelect
              id="job-priority-filter"
              label="Priority"
              onChange={(value) => {
                setPriority(value as JobPriority | "");
                setPage(1);
              }}
              options={priorityOptions}
              value={priority}
            />
          </div>
        </div>

        {jobsQuery.isLoading ? (
          <StatusCard title="Loading jobs" copy="Fetching the current repair queue." />
        ) : jobsQuery.isError ? (
          <StatusCard
            title="Jobs unavailable"
            copy={
              jobsQuery.error instanceof Error
                ? jobsQuery.error.message
                : "Jobs could not be loaded. Try again."
            }
          />
        ) : jobsQuery.data?.jobs.length ? (
          <div className="space-y-4">
            {jobsQuery.data.jobs.map((job) => (
              <Link
                className="block rounded-[2rem] border border-slate-200 bg-white p-5 transition hover:border-royal-300 hover:shadow-halo"
                href={`/jobs/${job.id}`}
                key={job.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-royal-700">
                      {job.jobNumber}
                    </p>
                    <h2 className="mt-2 text-xl font-semibold text-slate-950">
                      {job.customer.firstName} {job.customer.lastName}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {[job.vehicle.year, job.vehicle.make, job.vehicle.model]
                        .filter(Boolean)
                        .join(" ") || "Vehicle record"}
                    </p>
                    <p className="text-sm text-slate-500">
                      {job.vehicle.plateNumber || job.vehicle.vin || "No plate or VIN recorded"}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2 text-right">
                    <span className="rounded-full bg-royal-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-royal-700">
                      {job.status.replaceAll("_", " ")}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700">
                      {job.priority}
                    </span>
                  </div>
                </div>
              </Link>
            ))}

            <div className="flex items-center justify-between rounded-[2rem] border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-600">
              <span>
                Page {jobsQuery.data.pagination.page} of {jobsQuery.data.pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 disabled:opacity-50"
                  disabled={page >= jobsQuery.data.pagination.totalPages}
                  onClick={() =>
                    setPage((current) =>
                      Math.min(jobsQuery.data?.pagination.totalPages ?? current, current + 1)
                    )
                  }
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        ) : (
          <StatusCard
            title="No jobs found"
            copy={
              hasActiveFilters
                ? "No jobs match the current filters. Adjust the search, status, or priority and try again."
                : canWrite
                  ? "Create a repair job to start intake, assignment, and status tracking."
                  : "No jobs are assigned to your view yet."
            }
          />
        )}
      </section>

      <aside className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-2xl font-semibold text-slate-950">Create job</h2>
        <p className="mt-2 text-sm text-slate-600">
          Start a repair workflow by linking an existing customer and one of their vehicles.
        </p>

        {canWrite ? (
          <div className="mt-6">
            {jobOptionsQuery.isLoading ? (
              <StatusCard title="Loading options" copy="Fetching customers and assignees." />
            ) : jobOptionsQuery.isError || !jobOptionsQuery.data ? (
              <StatusCard
                title="Create form unavailable"
                copy={
                  jobOptionsQuery.error instanceof Error
                    ? jobOptionsQuery.error.message
                    : "Job options could not be loaded."
                }
              />
            ) : (
              <JobCreateForm
                onSubmit={async (input) => {
                  await createJobMutation.mutateAsync(input);
                }}
                options={jobOptionsQuery.data}
              />
            )}
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            Your role can view jobs but cannot create or edit them.
          </p>
        )}
      </aside>
    </div>
  );
}

function StatusCard({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-3 text-sm text-slate-600">{copy}</p>
    </div>
  );
}

function FilterSelect({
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
    <div className="min-w-0">
      <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={id}>
        {label}
      </label>
      <select
        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-royal-500"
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
