"use client";

import { useAuth } from "@/components/shared/auth-provider";
import {
  type UpdateEstimateInput,
  approveEstimate,
  createEstimateVersion,
  getEstimate,
  updateEstimate,
} from "@/lib/api/estimates";
import { canApproveEstimates, canManageEstimates } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useId, useState } from "react";

type EstimateDetailViewProps = {
  estimateId: string;
};

type EstimateFormState = {
  laborAmount: string;
  partsAmount: string;
  paintAmount: string;
  otherAmount: string;
  summary: string;
};

export function EstimateDetailView({ estimateId }: EstimateDetailViewProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [formValues, setFormValues] = useState<EstimateFormState | null>(null);
  const canWrite = canManageEstimates(user?.role);
  const canApprove = canApproveEstimates(user?.role);
  const laborId = useId();
  const partsId = useId();
  const paintId = useId();
  const otherId = useId();
  const summaryId = useId();

  const estimateQuery = useQuery({
    queryKey: ["estimate", estimateId],
    queryFn: () => getEstimate(estimateId),
  });

  useEffect(() => {
    if (!estimateQuery.data) {
      return;
    }

    const { estimate } = estimateQuery.data;
    setFormValues({
      laborAmount: estimate.laborAmount.toFixed(2),
      partsAmount: estimate.partsAmount.toFixed(2),
      paintAmount: estimate.paintAmount.toFixed(2),
      otherAmount: estimate.otherAmount.toFixed(2),
      summary: estimate.summary ?? "",
    });
  }, [estimateQuery.data]);

  const updateEstimateMutation = useMutation({
    mutationFn: (input: UpdateEstimateInput) => updateEstimate(estimateId, input),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["estimate", estimateId] });
      await queryClient.invalidateQueries({ queryKey: ["job-estimates", data.estimate.job.id] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", data.estimate.job.id] });
    },
  });

  const approveEstimateMutation = useMutation({
    mutationFn: () => approveEstimate(estimateId),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["estimate", estimateId] });
      await queryClient.invalidateQueries({ queryKey: ["job-estimates", data.estimate.job.id] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", data.estimate.job.id] });
    },
  });

  const createVersionMutation = useMutation({
    mutationFn: () => createEstimateVersion(estimateId),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["estimate", estimateId] });
      await queryClient.invalidateQueries({ queryKey: ["job-estimates", data.estimate.job.id] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", data.estimate.job.id] });
    },
  });

  if (estimateQuery.isLoading) {
    return <StatusCard title="Loading estimate" copy="Fetching estimate detail and job context." />;
  }

  if (estimateQuery.isError || !estimateQuery.data) {
    return (
      <StatusCard
        title="Estimate unavailable"
        copy={
          estimateQuery.error instanceof Error
            ? estimateQuery.error.message
            : "This estimate could not be loaded. Check the identifier or try again."
        }
      />
    );
  }

  const { estimate } = estimateQuery.data;
  const isDraft = estimate.status === "draft";
  const totalPreview = formValues
    ? (
        parseOptionalNumber(formValues.laborAmount) +
        parseOptionalNumber(formValues.partsAmount) +
        parseOptionalNumber(formValues.paintAmount) +
        parseOptionalNumber(formValues.otherAmount)
      ).toFixed(2)
    : estimate.totalAmount.toFixed(2);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <section className="space-y-6">
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm uppercase tracking-[0.22em] text-royal-700">
                {estimate.estimateNumber}
              </p>
              <h2 className="mt-2 text-3xl font-semibold text-slate-950">
                Estimate version {estimate.version}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Linked job {estimate.job.jobNumber} · {estimate.job.customer.firstName}{" "}
                {estimate.job.customer.lastName}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700">
                {estimate.status}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-royal-700">
                Total {formatCurrency(estimate.totalAmount)}
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Link
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition hover:border-royal-300"
              href={`/jobs/${estimate.job.id}`}
            >
              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Job</p>
              <p className="mt-2 font-medium text-slate-950">{estimate.job.jobNumber}</p>
              <p className="mt-1 text-sm text-slate-500">
                {estimate.job.status.replaceAll("_", " ")} · {estimate.job.priority}
              </p>
            </Link>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Vehicle</p>
              <p className="mt-2 font-medium text-slate-950">
                {[estimate.job.vehicle.year, estimate.job.vehicle.make, estimate.job.vehicle.model]
                  .filter(Boolean)
                  .join(" ") || "Vehicle detail"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {estimate.job.vehicle.plateNumber || "No plate recorded"}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
          <h3 className="text-2xl font-semibold text-slate-950">Estimate editor</h3>
          <p className="mt-2 text-sm text-slate-600">
            Draft amounts and notes here. Totals are recalculated on the server every time you save.
          </p>

          {canWrite && isDraft && formValues ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void updateEstimateMutation.mutateAsync({
                  laborAmount: parseOptionalNumber(formValues.laborAmount),
                  partsAmount: parseOptionalNumber(formValues.partsAmount),
                  paintAmount: parseOptionalNumber(formValues.paintAmount),
                  otherAmount: parseOptionalNumber(formValues.otherAmount),
                  summary: formValues.summary.trim(),
                });
              }}
            >
              <div className="grid gap-4 md:grid-cols-2">
                <AmountField
                  id={laborId}
                  label="Labor"
                  value={formValues.laborAmount}
                  onChange={(value) =>
                    setFormValues((current) =>
                      current ? { ...current, laborAmount: value } : current
                    )
                  }
                />
                <AmountField
                  id={partsId}
                  label="Parts"
                  value={formValues.partsAmount}
                  onChange={(value) =>
                    setFormValues((current) =>
                      current ? { ...current, partsAmount: value } : current
                    )
                  }
                />
                <AmountField
                  id={paintId}
                  label="Paint"
                  value={formValues.paintAmount}
                  onChange={(value) =>
                    setFormValues((current) =>
                      current ? { ...current, paintAmount: value } : current
                    )
                  }
                />
                <AmountField
                  id={otherId}
                  label="Other"
                  value={formValues.otherAmount}
                  onChange={(value) =>
                    setFormValues((current) =>
                      current ? { ...current, otherAmount: value } : current
                    )
                  }
                />
              </div>

              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor={summaryId}
                >
                  Summary
                </label>
                <textarea
                  className="min-h-32 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                  id={summaryId}
                  onChange={(event) =>
                    setFormValues((current) =>
                      current ? { ...current, summary: event.target.value } : current
                    )
                  }
                  value={formValues.summary}
                />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                Draft total preview:{" "}
                <span className="font-semibold">{formatCurrency(totalPreview)}</span>
              </div>

              <MutationNotice
                mutation={updateEstimateMutation}
                successText="Draft estimate saved."
              />

              <button
                className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                disabled={updateEstimateMutation.isPending}
                type="submit"
              >
                {updateEstimateMutation.isPending ? "Saving..." : "Save draft"}
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-3 rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
              <p>{estimate.summary || "No estimate summary added yet."}</p>
              {!isDraft ? (
                <p>
                  This estimate is no longer editable. Create a new version to continue changes.
                </p>
              ) : (
                <p>Your role has read-only access to estimates.</p>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="space-y-6">
        <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
          <h3 className="text-2xl font-semibold text-slate-950">Approval</h3>
          <div className="mt-4 space-y-2 text-sm text-slate-600">
            <p>
              Created by:{" "}
              <span className="font-medium text-slate-900">
                {estimate.createdBy?.fullName ?? "Unknown"}
              </span>
            </p>
            <p>
              Approved by:{" "}
              <span className="font-medium text-slate-900">
                {estimate.approvedBy?.fullName ?? "Not approved"}
              </span>
            </p>
            <p>
              Approved at:{" "}
              <span className="font-medium text-slate-900">
                {estimate.approvedAt ? formatDateTime(estimate.approvedAt) : "Pending approval"}
              </span>
            </p>
          </div>

          {canApprove && isDraft ? (
            <div className="mt-5 space-y-4">
              <MutationNotice mutation={approveEstimateMutation} successText="Estimate approved." />
              <button
                className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                disabled={approveEstimateMutation.isPending}
                onClick={() => void approveEstimateMutation.mutateAsync()}
                type="button"
              >
                {approveEstimateMutation.isPending ? "Approving..." : "Approve estimate"}
              </button>
            </div>
          ) : null}
        </div>

        <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
          <h3 className="text-2xl font-semibold text-slate-950">Versioning</h3>
          <p className="mt-2 text-sm text-slate-600">
            Create a new draft version without deleting estimate history.
          </p>

          {canWrite ? (
            <div className="mt-5 space-y-4">
              <MutationNotice
                mutation={createVersionMutation}
                successText="New draft version created. Refresh the estimate list on the job to open it."
              />
              <button
                className="rounded-full border border-slate-300 px-5 py-3 text-sm font-medium text-slate-800 transition hover:bg-white disabled:opacity-60"
                disabled={createVersionMutation.isPending}
                onClick={() => void createVersionMutation.mutateAsync()}
                type="button"
              >
                {createVersionMutation.isPending ? "Creating..." : "Create new version"}
              </button>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-600">
              Your role can review estimate history but cannot create new versions.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function AmountField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={id}>
        {label}
      </label>
      <input
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
        id={id}
        inputMode="decimal"
        min="0"
        onChange={(event) => onChange(event.target.value)}
        step="0.01"
        type="number"
        value={value}
      />
    </div>
  );
}

function MutationNotice({
  mutation,
  successText,
}: {
  mutation: {
    isError: boolean;
    isSuccess: boolean;
    error: Error | null;
  };
  successText: string;
}) {
  if (mutation.isError) {
    return (
      <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        {mutation.error?.message ?? "The estimate request could not be completed."}
      </p>
    );
  }

  if (mutation.isSuccess) {
    return (
      <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
        {successText}
      </p>
    );
  }

  return null;
}

function StatusCard({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
      <h2 className="text-2xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-3 text-slate-600">{copy}</p>
    </div>
  );
}

function parseOptionalNumber(value: string) {
  const parsed = Number.parseFloat(value || "0");
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrency(value: number | string) {
  const amount = typeof value === "string" ? Number.parseFloat(value) : value;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}
