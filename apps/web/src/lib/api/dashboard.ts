import { apiFetch } from "./client";

export type ManagerDashboardSummary = {
  recentWindowDays: number;
  generatedAt: string;
  kpis: {
    newLeads: number;
    activeJobs: number;
    delayedJobs: number;
    waitingApprovalJobs: number;
    waitingPartsJobs: number;
    overdueTasks: number;
    draftEstimates: number;
    approvedEstimates: number;
    outboundMessagesRecent: number;
  };
};

export type JobsByStatusSummary = {
  statuses: Array<{
    status: string;
    count: number;
  }>;
};

export type DelayedJobsResponse = {
  jobs: Array<{
    id: string;
    jobNumber: string;
    status: string;
    priority: string;
    etaDate: string | null;
    updatedAt: string;
    reasons: string[];
    customer: {
      id: string;
      fullName: string;
      phone: string;
    };
    vehicle: {
      id: string;
      summary: string;
      plateNumber: string | null;
    };
    assignedEstimator: {
      id: string;
      fullName: string;
      role: string;
    } | null;
    assignedTechnician: {
      id: string;
      fullName: string;
      role: string;
    } | null;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type OverdueTasksResponse = {
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    dueDate: string | null;
    job: {
      id: string;
      jobNumber: string;
      status: string;
      customerName: string;
    };
    assignedToUser: {
      id: string;
      fullName: string;
      role: string;
    } | null;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type EstimatesSummary = {
  draft: number;
  approved: number;
  superseded: number;
};

export type MessagesSummary = {
  recentWindowDays: number;
  outboundTotal: number;
  sms: number;
  email: number;
  failed: number;
};

export type WorkloadSummary = {
  users: Array<{
    userId: string;
    fullName: string;
    role: string;
    activeAssignedJobs: number;
    overdueAssignedTasks: number;
    delayedAssignedJobs: number;
  }>;
};

export type DailySummary = {
  generatedAt: string;
  headline: string;
  highlights: string[];
  recommendedActions: string[];
};

export type StoredDailySummary = {
  id: string;
  headline: string;
  highlights: string[];
  recommendedActions: string[];
  generatedAt: string;
  createdAt: string;
};

export async function getManagerDashboardSummary(days = 7) {
  return apiFetch<ManagerDashboardSummary>(`/api/dashboard/manager?days=${days}`);
}

export async function getJobsByStatusSummary() {
  return apiFetch<JobsByStatusSummary>("/api/dashboard/jobs-by-status");
}

export async function getDelayedJobs(page = 1, pageSize = 5) {
  return apiFetch<DelayedJobsResponse>(`/api/dashboard/delays?page=${page}&pageSize=${pageSize}`);
}

export async function getOverdueTasks(page = 1, pageSize = 5) {
  return apiFetch<OverdueTasksResponse>(
    `/api/dashboard/overdue-tasks?page=${page}&pageSize=${pageSize}`
  );
}

export async function getEstimatesSummary() {
  return apiFetch<EstimatesSummary>("/api/dashboard/estimates-summary");
}

export async function getMessagesSummary(days = 7) {
  return apiFetch<MessagesSummary>(`/api/dashboard/messages-summary?days=${days}`);
}

export async function getWorkloadSummary() {
  return apiFetch<WorkloadSummary>("/api/dashboard/workload");
}

export async function getDailySummary(days = 7) {
  return apiFetch<DailySummary>(`/api/dashboard/daily-summary?days=${days}&page=1&pageSize=5`);
}

export async function getLatestStoredDailySummary() {
  return apiFetch<{ summary: StoredDailySummary | null }>("/api/dashboard/daily-summary/latest");
}

export async function triggerDailySummary() {
  return apiFetch<{
    queued: true;
    latestQueueJob: {
      id: string;
      status: string;
      failedReason: string | null;
      createdAt: string;
      processedAt: string | null;
    };
  }>("/api/dashboard/daily-summary/trigger", {
    method: "POST",
  });
}
