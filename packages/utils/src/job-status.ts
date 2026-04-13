export const jobStatusOrder = [
  "draft",
  "scheduled",
  "in_progress",
  "awaiting_parts",
  "completed",
  "cancelled",
] as const;

export type JobStatus = (typeof jobStatusOrder)[number];

export function isTerminalJobStatus(status: JobStatus) {
  return status === "completed" || status === "cancelled";
}

export function getNextJobStatuses(status: JobStatus) {
  const transitions: Record<JobStatus, JobStatus[]> = {
    draft: ["scheduled", "cancelled"],
    scheduled: ["in_progress", "cancelled"],
    in_progress: ["awaiting_parts", "completed", "cancelled"],
    awaiting_parts: ["in_progress", "completed", "cancelled"],
    completed: [],
    cancelled: [],
  };

  return transitions[status];
}
