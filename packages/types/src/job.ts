export type JobStatus =
  | "draft"
  | "scheduled"
  | "in_progress"
  | "awaiting_parts"
  | "completed"
  | "cancelled";

export type JobPriority = "low" | "normal" | "high" | "urgent";

export type Job = {
  id: string;
  customerId: string;
  vehicleId: string;
  estimateId?: string;
  title: string;
  description?: string;
  status: JobStatus;
  priority: JobPriority;
  scheduledStartAt?: string;
  dueAt?: string;
  assignedUserIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type JobTask = {
  id: string;
  jobId: string;
  title: string;
  completed: boolean;
  assignedUserId?: string;
  dueAt?: string;
};
