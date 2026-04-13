"use client";

import {
  type DailySummary,
  type DelayedJobsResponse,
  type EstimatesSummary,
  type JobsByStatusSummary,
  type ManagerDashboardSummary,
  type MessagesSummary,
  type OverdueTasksResponse,
  type WorkloadSummary,
  getDailySummary,
  getDelayedJobs,
  getEstimatesSummary,
  getJobsByStatusSummary,
  getManagerDashboardSummary,
  getMessagesSummary,
  getOverdueTasks,
  getWorkloadSummary,
} from "@/lib/api/dashboard";
import { type UseQueryResult, useQueries } from "@tanstack/react-query";

const KPI_LABELS = [
  { key: "newLeads", label: "New leads" },
  { key: "activeJobs", label: "Active jobs" },
  { key: "delayedJobs", label: "Delayed jobs" },
  { key: "waitingApprovalJobs", label: "Waiting approval" },
  { key: "waitingPartsJobs", label: "Waiting parts" },
  { key: "overdueTasks", label: "Overdue tasks" },
  { key: "draftEstimates", label: "Draft estimates" },
  { key: "approvedEstimates", label: "Approved estimates" },
  { key: "outboundMessagesRecent", label: "Outbound messages" },
] as const;

type DashboardQueryResult<T> = UseQueryResult<T, Error>;

export function DashboardShell() {
  const [
    summaryQuery,
    statusQuery,
    delayedJobsQuery,
    overdueTasksQuery,
    estimatesQuery,
    messagesQuery,
    workloadQuery,
    dailySummaryQuery,
  ] = useQueries({
    queries: [
      {
        queryKey: ["manager-dashboard-summary"],
        queryFn: () => getManagerDashboardSummary(),
      },
      {
        queryKey: ["manager-dashboard-statuses"],
        queryFn: getJobsByStatusSummary,
      },
      {
        queryKey: ["manager-dashboard-delays"],
        queryFn: () => getDelayedJobs(),
      },
      {
        queryKey: ["manager-dashboard-overdue-tasks"],
        queryFn: () => getOverdueTasks(),
      },
      {
        queryKey: ["manager-dashboard-estimates"],
        queryFn: getEstimatesSummary,
      },
      {
        queryKey: ["manager-dashboard-messages"],
        queryFn: () => getMessagesSummary(),
      },
      {
        queryKey: ["manager-dashboard-workload"],
        queryFn: getWorkloadSummary,
      },
      {
        queryKey: ["manager-dashboard-daily-summary"],
        queryFn: () => getDailySummary(),
      },
    ],
  });

  if (summaryQuery.isLoading) {
    return <StateCard title="Loading dashboard" copy="Aggregating live shop metrics." />;
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <StateCard
        title="Dashboard unavailable"
        copy={
          summaryQuery.error instanceof Error
            ? summaryQuery.error.message
            : "The manager dashboard could not be loaded."
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {KPI_LABELS.map(({ key, label }) => (
          <KpiCard
            key={key}
            label={label}
            value={summaryQuery.data.kpis[key]}
            suffix={
              key === "outboundMessagesRecent"
                ? `last ${summaryQuery.data.recentWindowDays}d`
                : undefined
            }
          />
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <DailySummaryCard query={dailySummaryQuery} />
        <StatusDistributionCard query={statusQuery} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <DelayedJobsCard query={delayedJobsQuery} />
        <div className="space-y-6">
          <EstimatesSummaryCard query={estimatesQuery} />
          <MessagesSummaryCard query={messagesQuery} />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <OverdueTasksCard query={overdueTasksQuery} />
        <WorkloadCard query={workloadQuery} />
      </section>
    </div>
  );
}

function KpiCard({
  label,
  value,
  suffix,
}: {
  label: string;
  value: number;
  suffix?: string;
}) {
  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-3 text-4xl font-semibold text-slate-950">{value}</p>
      {suffix ? <p className="mt-2 text-sm text-slate-500">{suffix}</p> : null}
    </div>
  );
}

function DailySummaryCard({ query }: { query: DashboardQueryResult<DailySummary> }) {
  return (
    <section className="rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-slate-50 shadow-halo">
      <p className="text-xs uppercase tracking-[0.24em] text-gold-400">Daily summary</p>
      {query.isLoading ? (
        <p className="mt-4 text-sm text-slate-300">Building the operations summary...</p>
      ) : query.isError || !query.data ? (
        <p className="mt-4 text-sm text-rose-200">
          {query.error instanceof Error ? query.error.message : "Daily summary unavailable."}
        </p>
      ) : (
        <>
          <h2 className="mt-3 text-3xl font-semibold">{query.data.headline}</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <SummaryList title="Highlights" items={query.data.highlights} />
            <SummaryList title="Recommended actions" items={query.data.recommendedActions} />
          </div>
        </>
      )}
    </section>
  );
}

function SummaryList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-[1.5rem] bg-white/10 p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-300">{title}</p>
      <ul className="mt-3 space-y-2 text-sm text-slate-100">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function StatusDistributionCard({ query }: { query: DashboardQueryResult<JobsByStatusSummary> }) {
  return (
    <Card title="Jobs by status" subtitle="Current lifecycle distribution across the shop.">
      {query.isLoading ? (
        <p className="text-sm text-slate-600">Loading status counts...</p>
      ) : query.isError || !query.data ? (
        <p className="text-sm text-rose-700">
          {query.error instanceof Error ? query.error.message : "Status summary unavailable."}
        </p>
      ) : (
        <div className="space-y-3">
          {query.data.statuses.map((status) => {
            const maxCount = Math.max(...query.data.statuses.map((entry) => entry.count), 1);
            const width = status.count > 0 ? `${(status.count / maxCount) * 100}%` : "0%";

            return (
              <div key={status.status}>
                <div className="mb-1 flex items-center justify-between text-sm text-slate-700">
                  <span>{status.status.replaceAll("_", " ")}</span>
                  <span className="font-medium text-slate-950">{status.count}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-royal-600" style={{ width }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function DelayedJobsCard({ query }: { query: DashboardQueryResult<DelayedJobsResponse> }) {
  return (
    <Card
      title="Delayed and at-risk jobs"
      subtitle="ETA misses and stale jobs that need follow-up."
    >
      {query.isLoading ? (
        <p className="text-sm text-slate-600">Loading delayed jobs...</p>
      ) : query.isError || !query.data ? (
        <p className="text-sm text-rose-700">
          {query.error instanceof Error ? query.error.message : "Delayed jobs unavailable."}
        </p>
      ) : query.data.jobs.length ? (
        <div className="space-y-4">
          {query.data.jobs.map((job) => (
            <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4" key={job.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-royal-700">
                    {job.jobNumber}
                  </p>
                  <h3 className="mt-2 text-lg font-semibold text-slate-950">
                    {job.customer.fullName}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">{job.vehicle.summary}</p>
                </div>
                <div className="text-right text-sm text-slate-600">
                  <p className="font-medium text-slate-950">{job.status.replaceAll("_", " ")}</p>
                  <p>ETA: {job.etaDate ? formatDate(job.etaDate) : "No ETA"}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {job.reasons.map((reason) => (
                  <span
                    className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium uppercase tracking-[0.15em] text-amber-800"
                    key={reason}
                  >
                    {reason.replaceAll("_", " ")}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">No delayed or at-risk jobs are flagged right now.</p>
      )}
    </Card>
  );
}

function OverdueTasksCard({ query }: { query: DashboardQueryResult<OverdueTasksResponse> }) {
  return (
    <Card title="Overdue tasks" subtitle="Tasks past due and not yet complete.">
      {query.isLoading ? (
        <p className="text-sm text-slate-600">Loading overdue tasks...</p>
      ) : query.isError || !query.data ? (
        <p className="text-sm text-rose-700">
          {query.error instanceof Error ? query.error.message : "Overdue tasks unavailable."}
        </p>
      ) : query.data.tasks.length ? (
        <div className="space-y-3">
          {query.data.tasks.map((task) => (
            <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4" key={task.id}>
              <p className="text-sm font-semibold text-slate-950">{task.title}</p>
              <p className="mt-1 text-sm text-slate-500">
                {task.job.jobNumber} · {task.job.customerName}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Due {task.dueDate ? formatDateTime(task.dueDate) : "No due date"} ·{" "}
                {task.status.replaceAll("_", " ")}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">No overdue tasks right now.</p>
      )}
    </Card>
  );
}

function EstimatesSummaryCard({ query }: { query: DashboardQueryResult<EstimatesSummary> }) {
  return (
    <Card title="Estimates" subtitle="Current draft and approved estimate volume.">
      {query.isLoading ? (
        <p className="text-sm text-slate-600">Loading estimate metrics...</p>
      ) : query.isError || !query.data ? (
        <p className="text-sm text-rose-700">
          {query.error instanceof Error ? query.error.message : "Estimate summary unavailable."}
        </p>
      ) : (
        <dl className="grid gap-4 sm:grid-cols-3">
          <Metric label="Draft" value={query.data.draft} />
          <Metric label="Approved" value={query.data.approved} />
          <Metric label="Superseded" value={query.data.superseded} />
        </dl>
      )}
    </Card>
  );
}

function MessagesSummaryCard({ query }: { query: DashboardQueryResult<MessagesSummary> }) {
  return (
    <Card title="Recent communications" subtitle="Outbound customer messaging in the last 7 days.">
      {query.isLoading ? (
        <p className="text-sm text-slate-600">Loading messaging metrics...</p>
      ) : query.isError || !query.data ? (
        <p className="text-sm text-rose-700">
          {query.error instanceof Error ? query.error.message : "Message summary unavailable."}
        </p>
      ) : (
        <dl className="grid gap-4 sm:grid-cols-2">
          <Metric label="Outbound total" value={query.data.outboundTotal} />
          <Metric label="SMS" value={query.data.sms} />
          <Metric label="Email" value={query.data.email} />
          <Metric label="Failed" value={query.data.failed} />
        </dl>
      )}
    </Card>
  );
}

function WorkloadCard({ query }: { query: DashboardQueryResult<WorkloadSummary> }) {
  return (
    <Card title="Workload" subtitle="Assigned-job and overdue-task pressure by staff member.">
      {query.isLoading ? (
        <p className="text-sm text-slate-600">Loading workload summary...</p>
      ) : query.isError || !query.data ? (
        <p className="text-sm text-rose-700">
          {query.error instanceof Error ? query.error.message : "Workload summary unavailable."}
        </p>
      ) : query.data.users.length ? (
        <div className="space-y-3">
          {query.data.users.map((user) => (
            <div
              className="flex items-center justify-between gap-4 rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4"
              key={user.userId}
            >
              <div>
                <p className="text-sm font-semibold text-slate-950">{user.fullName}</p>
                <p className="text-sm text-slate-500">{user.role.replaceAll("_", " ")}</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-right text-sm text-slate-600">
                <div>
                  <p className="font-semibold text-slate-950">{user.activeAssignedJobs}</p>
                  <p>active</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-950">{user.delayedAssignedJobs}</p>
                  <p>delayed</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-950">{user.overdueAssignedTasks}</p>
                  <p>overdue</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">No staff workload data is available yet.</p>
      )}
    </Card>
  );
}

function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-halo">
      <h2 className="text-2xl font-semibold text-slate-950">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4">
      <dt className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</dt>
      <dd className="mt-2 text-3xl font-semibold text-slate-950">{value}</dd>
    </div>
  );
}

function StateCard({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-3 text-sm text-slate-600">{copy}</p>
    </div>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}
