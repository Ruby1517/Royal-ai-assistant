"use client";

import { useAuth } from "@/components/shared/auth-provider";
import { type CreateEstimateInput, createEstimate, listJobEstimates } from "@/lib/api/estimates";
import { canApproveEstimates, canManageEstimates } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useMemo, useState } from "react";

type JobEstimatesSectionProps = {
  jobId: string;
};

type EstimateFormState = {
  laborAmount: string;
  partsAmount: string;
  paintAmount: string;
  otherAmount: string;
  summary: string;
};

const emptyFormState: EstimateFormState = {
  laborAmount: "",
  partsAmount: "",
  paintAmount: "",
  otherAmount: "",
  summary: "",
};

export function JobEstimatesSection({ jobId }: JobEstimatesSectionProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [formValues, setFormValues] = useState<EstimateFormState>(emptyFormState);
  const canWrite = canManageEstimates(user?.role);
  const canApprove = canApproveEstimates(user?.role);
  const laborId = useId();
  const partsId = useId();
  const paintId = useId();
  const otherId = useId();
  const summaryId = useId();

  const estimatesQuery = useQuery({
    queryKey: ["job-estimates", jobId],
    queryFn: () => listJobEstimates(jobId),
  });

  const createEstimateMutation = useMutation({
    mutationFn: async (input: CreateEstimateInput) => createEstimate(jobId, input),
    onSuccess: async () => {
      setFormValues(emptyFormState);
      await queryClient.invalidateQueries({ queryKey: ["job-estimates", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
    },
  });

  const latestEstimate = estimatesQuery.data?.estimates[0] ?? null;
  const hasEstimates = Boolean(estimatesQuery.data?.estimates.length);
  const canCreateInitialEstimate =
    canWrite && !estimatesQuery.isLoading && !estimatesQuery.isError && !hasEstimates;
  const estimateTotalPreview = useMemo(() => {
    const values = [
      formValues.laborAmount,
      formValues.partsAmount,
      formValues.paintAmount,
      formValues.otherAmount,
    ];

    const total = values.reduce((sum, value) => sum + (Number.parseFloat(value || "0") || 0), 0);
    return total.toFixed(2);
  }, [formValues]);

  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-semibold text-slate-950">Estimates</h3>
          <p className="mt-2 text-sm text-slate-600">
            Draft, review, approve, and version repair estimates for this job.
          </p>
        </div>

        {latestEstimate ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Latest estimate</p>
            <p className="mt-1 text-sm font-medium text-slate-950">
              {latestEstimate.estimateNumber} · v{latestEstimate.version}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-royal-700">
              {latestEstimate.status}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-6 space-y-4">
        {estimatesQuery.isLoading ? (
          <p className="text-sm text-slate-600">Loading estimate history...</p>
        ) : estimatesQuery.isError ? (
          <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {estimatesQuery.error instanceof Error
              ? estimatesQuery.error.message
              : "Estimate history could not be loaded."}
          </p>
        ) : estimatesQuery.data?.estimates.length ? (
          estimatesQuery.data.estimates.map((estimate) => (
            <Link
              className="block rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 transition hover:border-royal-300"
              href={`/estimates/${estimate.id}`}
              key={estimate.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-950">
                    {estimate.estimateNumber} · v{estimate.version}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Updated {formatDateTime(estimate.updatedAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-950">
                    {formatCurrency(estimate.totalAmount)}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                    {estimate.status}
                  </p>
                </div>
              </div>
              {estimate.summary ? (
                <p className="mt-3 line-clamp-2 text-sm text-slate-600">{estimate.summary}</p>
              ) : null}
            </Link>
          ))
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
            No estimates have been created for this job yet.
          </p>
        )}
      </div>

      {canCreateInitialEstimate ? (
        <form
          className="mt-6 space-y-4 rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void createEstimateMutation.mutateAsync({
              laborAmount: parseOptionalNumber(formValues.laborAmount),
              partsAmount: parseOptionalNumber(formValues.partsAmount),
              paintAmount: parseOptionalNumber(formValues.paintAmount),
              otherAmount: parseOptionalNumber(formValues.otherAmount),
              summary: formValues.summary.trim() || undefined,
            });
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <AmountField
              id={laborId}
              label="Labor"
              value={formValues.laborAmount}
              onChange={(value) => setFormValues((current) => ({ ...current, laborAmount: value }))}
            />
            <AmountField
              id={partsId}
              label="Parts"
              value={formValues.partsAmount}
              onChange={(value) => setFormValues((current) => ({ ...current, partsAmount: value }))}
            />
            <AmountField
              id={paintId}
              label="Paint"
              value={formValues.paintAmount}
              onChange={(value) => setFormValues((current) => ({ ...current, paintAmount: value }))}
            />
            <AmountField
              id={otherId}
              label="Other"
              value={formValues.otherAmount}
              onChange={(value) => setFormValues((current) => ({ ...current, otherAmount: value }))}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={summaryId}>
              Summary
            </label>
            <textarea
              className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
              id={summaryId}
              onChange={(event) =>
                setFormValues((current) => ({ ...current, summary: event.target.value }))
              }
              value={formValues.summary}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
            Draft total preview:{" "}
            <span className="font-semibold">{formatCurrency(estimateTotalPreview)}</span>
            <p className="mt-1 text-xs text-slate-500">
              Final total is still calculated on the server when the draft is saved.
            </p>
          </div>

          <MutationNotice mutation={createEstimateMutation} />

          <button
            className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
            disabled={createEstimateMutation.isPending}
            type="submit"
          >
            {createEstimateMutation.isPending ? "Creating..." : "Create estimate"}
          </button>
        </form>
      ) : hasEstimates ? (
        <p className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Estimate history already exists for this job. Open the latest estimate to create a new
          version.
        </p>
      ) : estimatesQuery.isLoading || estimatesQuery.isError ? null : canWrite ? (
        <p className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Estimate creation will be available once the current estimate history is confirmed.
        </p>
      ) : canApprove ? null : (
        <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Your role has read-only access to estimates.
        </p>
      )}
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
}: {
  mutation: {
    isError: boolean;
    isSuccess: boolean;
    error: Error | null;
  };
}) {
  if (mutation.isError) {
    return (
      <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        {mutation.error?.message ?? "The estimate could not be saved."}
      </p>
    );
  }

  if (mutation.isSuccess) {
    return (
      <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
        Estimate saved. Open it from the list to review or approve it.
      </p>
    );
  }

  return null;
}

function parseOptionalNumber(value: string) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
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
