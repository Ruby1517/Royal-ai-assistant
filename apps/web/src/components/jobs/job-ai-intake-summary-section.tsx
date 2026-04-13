"use client";

import { useAuth } from "@/components/shared/auth-provider";
import {
  type AiIntakeSummaryDraft,
  type AiRunSummary,
  getAiIntakeSummary,
  listAiRuns,
  retryAiIntakeSummary,
  triggerAiIntakeSummary,
} from "@/lib/api/jobs";
import { canTriggerAiIntakeSummary } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

type JobAiIntakeSummarySectionProps = {
  jobId: string;
};

export function JobAiIntakeSummarySection({ jobId }: JobAiIntakeSummarySectionProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canTrigger = canTriggerAiIntakeSummary(user?.role);

  const summaryQuery = useQuery({
    queryKey: ["job-ai-intake-summary", jobId],
    queryFn: () => getAiIntakeSummary(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.latestQueueJob?.status;
      return status === "queued" || status === "processing" ? 4000 : false;
    },
  });

  const runsQuery = useQuery({
    queryKey: ["job-ai-runs", jobId],
    queryFn: () => listAiRuns(jobId),
    refetchInterval: () => {
      const latestQueueStatus = summaryQuery.data?.latestQueueJob?.status;
      return latestQueueStatus === "queued" || latestQueueStatus === "processing" ? 4000 : false;
    },
  });

  const queueSummaryMutation = useMutation({
    mutationFn: () => triggerAiIntakeSummary(jobId),
    onSuccess: async () => {
      await invalidateAiQueries(queryClient, jobId);
    },
  });

  const retrySummaryMutation = useMutation({
    mutationFn: () => retryAiIntakeSummary(jobId),
    onSuccess: async () => {
      await invalidateAiQueries(queryClient, jobId);
    },
  });

  if (summaryQuery.isLoading) {
    return (
      <SectionCard
        description="Review the current AI-generated draft and queue a new summary when needed."
        title="AI intake summary"
      >
        <p className="text-sm text-slate-600">Loading AI summary state...</p>
      </SectionCard>
    );
  }

  if (summaryQuery.isError) {
    return (
      <SectionCard
        description="Review the current AI-generated draft and queue a new summary when needed."
        title="AI intake summary"
      >
        <ErrorNotice
          message={
            summaryQuery.error instanceof Error
              ? summaryQuery.error.message
              : "The AI intake summary could not be loaded."
          }
        />
      </SectionCard>
    );
  }

  const summaryData = summaryQuery.data;
  const summary = summaryData?.summary ?? null;
  const latestQueueJob = summaryData?.latestQueueJob ?? null;
  const latestRun = summaryData?.latestRun ?? null;
  const currentStatus = getAiDisplayStatus(latestQueueJob?.status, latestRun?.status);
  const isQueued = currentStatus === "queued" || currentStatus === "processing";
  const canRetry = Boolean(summary || latestRun || latestQueueJob);
  const latestFailureMessage = getLatestFailureMessage({
    currentStatus,
    latestQueueJob,
    latestRun,
  });

  return (
    <SectionCard
      description="Draft-only AI output from intake notes, customer and vehicle context, damage report details, and job media metadata."
      title="AI intake summary"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
            AI-generated draft
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700">
            {formatJobStatus(currentStatus)}
          </span>
        </div>

        {canTrigger ? (
          <div className="flex flex-wrap gap-2">
            <button
              className="rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
              disabled={
                queueSummaryMutation.isPending || retrySummaryMutation.isPending || isQueued
              }
              onClick={() => void queueSummaryMutation.mutateAsync()}
              type="button"
            >
              {queueSummaryMutation.isPending ? "Queueing..." : "Generate summary"}
            </button>
            <button
              className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 disabled:opacity-60"
              disabled={
                retrySummaryMutation.isPending ||
                queueSummaryMutation.isPending ||
                isQueued ||
                !canRetry
              }
              onClick={() => void retrySummaryMutation.mutateAsync()}
              type="button"
            >
              {retrySummaryMutation.isPending ? "Queueing retry..." : "Retry"}
            </button>
          </div>
        ) : null}
      </div>

      <p className="mt-4 text-sm text-slate-600">
        This result is never treated as final truth. Staff review is required before using it in
        downstream work.
      </p>

      {isQueued ? (
        <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          The AI summary has been queued and is still processing. This card refreshes automatically.
        </div>
      ) : null}

      {queueSummaryMutation.isError ? (
        <div className="mt-4">
          <ErrorNotice
            message={
              queueSummaryMutation.error instanceof Error
                ? queueSummaryMutation.error.message
                : "The summary could not be queued."
            }
          />
        </div>
      ) : null}

      {retrySummaryMutation.isError ? (
        <div className="mt-4">
          <ErrorNotice
            message={
              retrySummaryMutation.error instanceof Error
                ? retrySummaryMutation.error.message
                : "The retry request could not be queued."
            }
          />
        </div>
      ) : null}

      {latestFailureMessage ? (
        <div className="mt-4">
          <ErrorNotice message={latestFailureMessage} />
        </div>
      ) : null}

      {summary ? (
        <SummaryPanel summary={summary} />
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
          No AI draft summary has been generated for this job yet.
        </div>
      )}

      <div className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-lg font-semibold text-slate-950">Recent AI runs</h4>
          {latestRun ? (
            <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
              Latest run {formatDateTime(latestRun.createdAt)}
            </p>
          ) : null}
        </div>

        {runsQuery.isLoading ? (
          <p className="mt-3 text-sm text-slate-600">Loading prior runs...</p>
        ) : runsQuery.isError ? (
          <div className="mt-3">
            <ErrorNotice
              message={
                runsQuery.error instanceof Error
                  ? runsQuery.error.message
                  : "Prior AI runs could not be loaded."
              }
            />
          </div>
        ) : runsQuery.data?.runs.length ? (
          <div className="mt-4 space-y-3">
            {runsQuery.data.runs.map((run) => (
              <RunCard key={run.id} run={run} />
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
            No AI runs recorded yet.
          </p>
        )}
      </div>
    </SectionCard>
  );
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <h3 className="text-2xl font-semibold text-slate-950">{title}</h3>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function SummaryPanel({ summary }: { summary: AiIntakeSummaryDraft }) {
  return (
    <div className="mt-5 space-y-4 rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Narrative summary</p>
        <p className="mt-2 text-sm leading-6 text-slate-700">{summary.narrativeSummary}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Severity suggestion</p>
          <p className="mt-2 text-sm font-medium text-slate-950">
            {formatJobStatus(summary.severitySuggestion)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
            Affected areas suggestion
          </p>
          <p className="mt-2 text-sm text-slate-700">
            {summary.affectedAreasSuggestion.length
              ? summary.affectedAreasSuggestion.map(formatJobStatus).join(", ")
              : "No likely affected areas identified."}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
            Missing details or weak coverage
          </p>
          {summary.missingInfo.length ? (
            <ul className="mt-2 space-y-2 text-sm text-slate-700">
              {summary.missingInfo.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-700">No missing details flagged.</p>
          )}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Confidence notes</p>
          <p className="mt-2 text-sm text-slate-700">{summary.confidenceNotes}</p>
        </div>
      </div>
    </div>
  );
}

function RunCard({ run }: { run: AiRunSummary }) {
  const errorMessage =
    run.outputPayload &&
    "errorMessage" in run.outputPayload &&
    typeof run.outputPayload.errorMessage === "string"
      ? run.outputPayload.errorMessage
      : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-950">{formatJobStatus(run.status)}</p>
          <p className="mt-1 text-sm text-slate-500">{formatDateTime(run.createdAt)}</p>
        </div>
        {run.reviewRequired ? (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
            Review required
          </span>
        ) : null}
      </div>

      {errorMessage ? (
        <p className="mt-3 text-sm text-rose-700">{errorMessage}</p>
      ) : run.outputPayload && "narrativeSummary" in run.outputPayload ? (
        <p className="mt-3 text-sm text-slate-700">{run.outputPayload.narrativeSummary}</p>
      ) : null}
    </div>
  );
}

function ErrorNotice({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {message}
    </div>
  );
}

function formatJobStatus(value: string) {
  return value.replaceAll("_", " ");
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString();
}

function getAiDisplayStatus(
  queueStatus?: string | null,
  runStatus?: AiRunSummary["status"] | null
) {
  if (queueStatus === "queued" || queueStatus === "processing" || queueStatus === "failed") {
    return queueStatus;
  }

  if (runStatus) {
    return runStatus;
  }

  if (queueStatus) {
    return queueStatus;
  }

  return "idle";
}

function getLatestFailureMessage(input: {
  currentStatus: string;
  latestQueueJob: { failedReason: string | null } | null;
  latestRun: AiRunSummary | null;
}) {
  if (input.currentStatus === "failed" && input.latestQueueJob?.failedReason) {
    return input.latestQueueJob.failedReason;
  }

  if (
    input.latestRun?.status === "failed" &&
    input.latestRun.outputPayload &&
    "errorMessage" in input.latestRun.outputPayload &&
    typeof input.latestRun.outputPayload.errorMessage === "string"
  ) {
    return input.latestRun.outputPayload.errorMessage;
  }

  return null;
}

async function invalidateAiQueries(queryClient: ReturnType<typeof useQueryClient>, jobId: string) {
  await queryClient.invalidateQueries({ queryKey: ["job-ai-intake-summary", jobId] });
  await queryClient.invalidateQueries({ queryKey: ["job-ai-runs", jobId] });
  await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
  await queryClient.invalidateQueries({ queryKey: ["job", jobId] });
}
