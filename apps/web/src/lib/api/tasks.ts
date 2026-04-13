import type { UserRole } from "@/lib/auth/types";
import { apiFetch } from "./client";

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
export type TaskPriority = "low" | "normal" | "high" | "urgent";

export type TaskStaffSummary = {
  id: string;
  fullName: string;
  role: UserRole;
};

export type TaskRecord = {
  id: string;
  jobId: string;
  title: string;
  description: string | null;
  assignedToUserId: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  job: {
    id: string;
    jobNumber: string;
    status: string;
    customer: {
      id: string;
      fullName: string;
    };
  };
  assignedToUser: TaskStaffSummary | null;
  createdBy: TaskStaffSummary | null;
};

export type TaskListResponse = {
  tasks: TaskRecord[];
};

export type PaginatedTasksResponse = {
  tasks: TaskRecord[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type TaskOptionsResponse = {
  users: TaskStaffSummary[];
};

export type UpsertTaskInput = {
  title?: string;
  description?: string | null;
  assignedToUserId?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
};

export async function listJobTasks(jobId: string) {
  return apiFetch<TaskListResponse>(`/api/jobs/${jobId}/tasks`);
}

export async function createJobTask(
  jobId: string,
  input: Required<Pick<UpsertTaskInput, "title">> & UpsertTaskInput
) {
  return apiFetch<{ task: TaskRecord }>(`/api/jobs/${jobId}/tasks`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateTask(taskId: string, input: UpsertTaskInput) {
  return apiFetch<{ task: TaskRecord }>(`/api/tasks/${taskId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function updateTaskStatus(taskId: string, status: TaskStatus) {
  return apiFetch<{ task: TaskRecord }>(`/api/tasks/${taskId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function listAssignedTasks(page = 1, pageSize = 20) {
  return apiFetch<PaginatedTasksResponse>(
    `/api/tasks/assigned/me?page=${page}&pageSize=${pageSize}`
  );
}

export async function listOverdueTasks(page = 1, pageSize = 20) {
  return apiFetch<PaginatedTasksResponse>(`/api/tasks/overdue?page=${page}&pageSize=${pageSize}`);
}

export async function getTaskOptions() {
  return apiFetch<TaskOptionsResponse>("/api/tasks/options");
}
