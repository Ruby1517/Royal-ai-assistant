import { apiFetch } from "@/lib/api/client";
import type { CustomerSummary, VehicleSummary } from "@/lib/api/customers";
import type { UserRole } from "@/lib/auth/types";

export type JobStatus =
  | "new_lead"
  | "scheduled"
  | "vehicle_arrived"
  | "inspection_complete"
  | "estimate_prepared"
  | "waiting_approval"
  | "waiting_parts"
  | "in_repair"
  | "paint"
  | "reassembly"
  | "quality_check"
  | "ready_for_pickup"
  | "closed";

export type JobPriority = "low" | "normal" | "high" | "urgent";
export type JobSource = "website" | "phone" | "walk_in" | "referral" | "insurance";
export type MediaCategory =
  | "damage_photo"
  | "progress_photo"
  | "estimate_doc"
  | "invoice_doc"
  | "pickup_photo";
export type DamageSeverity = "minor" | "moderate" | "severe";
export type AiSeveritySuggestion = DamageSeverity | "unknown";
export type DamageArea =
  | "front_bumper"
  | "rear_bumper"
  | "hood"
  | "trunk"
  | "roof"
  | "windshield"
  | "left_fender"
  | "right_fender"
  | "left_front_door"
  | "right_front_door"
  | "left_rear_door"
  | "right_rear_door"
  | "left_headlight"
  | "right_headlight"
  | "left_taillight"
  | "right_taillight"
  | "grille"
  | "quarter_panel"
  | "mirror"
  | "wheel"
  | "other";

export type JobStaffSummary = {
  id: string;
  fullName: string;
  role: UserRole;
};

export type JobSummary = {
  id: string;
  jobNumber: string;
  status: JobStatus;
  priority: JobPriority;
  source: JobSource;
  scheduledAt: string | null;
  etaDate: string | null;
  actualCompletionDate: string | null;
  createdAt: string;
  updatedAt: string;
  assignedEstimatorId: string | null;
  assignedTechnicianId: string | null;
  customer: Pick<CustomerSummary, "id" | "firstName" | "lastName" | "phone">;
  vehicle: Pick<VehicleSummary, "id" | "year" | "make" | "model" | "plateNumber" | "vin">;
  assignedEstimator: JobStaffSummary | null;
  assignedTechnician: JobStaffSummary | null;
};

export type JobDetail = JobSummary & {
  customerId: string;
  vehicleId: string;
  intakeNotes: string | null;
  aiIntakeSummary: string | null;
  createdById: string | null;
  customer: Pick<
    CustomerSummary,
    "id" | "firstName" | "lastName" | "phone" | "email" | "preferredContactMethod"
  >;
  vehicle: VehicleSummary;
  createdBy: JobStaffSummary | null;
};

export type JobTimelineItem = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
  user: JobStaffSummary | null;
};

export type JobsListResponse = {
  jobs: JobSummary[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type JobResponse = {
  job: JobDetail;
};

export type JobTimelineResponse = {
  timeline: JobTimelineItem[];
};

export type JobMediaItem = {
  id: string;
  jobId: string;
  uploadedById: string | null;
  fileUrl: string;
  fileKey: string;
  fileType: string;
  category: MediaCategory;
  caption: string | null;
  createdAt: string;
  viewUrl?: string;
  uploadedBy: JobStaffSummary | null;
};

export type JobMediaListResponse = {
  media: JobMediaItem[];
};

export type SignedMediaReadItem = {
  mediaId: string;
  fileType: string;
  category: MediaCategory;
  readUrl: string;
  expiresAt: string;
};

export type SignedMediaReadUrlResponse = {
  media: SignedMediaReadItem;
};

export type JobMediaReadUrlsResponse = {
  items: SignedMediaReadItem[];
};

export type AffectedAreasPayload = {
  areas: DamageArea[];
  otherText?: string;
};

export type JobDamageReport = {
  id: string;
  jobId: string;
  severity: DamageSeverity | null;
  affectedAreas: AffectedAreasPayload | null;
  humanSummary: string | null;
  aiSummary: string | null;
  estimatorNotes: string | null;
  approvedById: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  approvedBy: JobStaffSummary | null;
};

export type JobDamageReportResponse = {
  damageReport: JobDamageReport | null;
};

export type AiIntakeSummaryDraft = {
  narrativeSummary: string;
  severitySuggestion: AiSeveritySuggestion;
  affectedAreasSuggestion: Exclude<DamageArea, "other">[];
  missingInfo: string[];
  confidenceNotes: string;
};

export type AiQueueJobSummary = {
  id: string;
  status: string;
  failedReason: string | null;
  createdAt: string;
  processedAt: string | null;
};

export type AiRunSummary = {
  id: string;
  jobId: string | null;
  agentName: string;
  status: "success" | "failed" | "review_required";
  reviewRequired: boolean;
  createdAt: string;
  outputPayload:
    | (AiIntakeSummaryDraft & {
        errorMessage?: never;
      })
    | {
        errorMessage: string;
      }
    | null;
};

export type AiIntakeSummaryResponse = {
  summary: AiIntakeSummaryDraft | null;
  narrativeSummary: string | null;
  latestQueueJob: AiQueueJobSummary | null;
  latestRun: AiRunSummary | null;
};

export type AiRunsResponse = {
  runs: AiRunSummary[];
};

export type JobOptionsResponse = {
  customers: Array<Pick<CustomerSummary, "id" | "firstName" | "lastName" | "phone">>;
  estimators: JobStaffSummary[];
  technicians: JobStaffSummary[];
  statusOptions: JobStatus[];
  priorityOptions: JobPriority[];
  sourceOptions: JobSource[];
};

export type CreateJobInput = {
  customerId: string;
  vehicleId: string;
  assignedEstimatorId?: string | null;
  assignedTechnicianId?: string | null;
  status?: JobStatus;
  priority?: JobPriority;
  source?: JobSource;
  intakeNotes?: string;
  scheduledAt?: string;
  etaDate?: string;
  actualCompletionDate?: string;
};

export type UpdateJobInput = {
  priority?: JobPriority;
  source?: JobSource;
  intakeNotes?: string;
  scheduledAt?: string | null;
  etaDate?: string | null;
  actualCompletionDate?: string | null;
};

export type UpdateJobStatusInput = {
  status: JobStatus;
};

export type AssignJobInput = {
  assignedEstimatorId?: string | null;
  assignedTechnicianId?: string | null;
};

export type PresignMediaUploadInput = {
  jobId: string;
  fileName: string;
  fileType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  fileSize: number;
  category: MediaCategory;
};

export type PresignMediaUploadResponse = {
  uploadUrl: string;
  expiresInSeconds: number;
  method: "PUT";
  headers: {
    "Content-Type": string;
  };
  fileKey: string;
  fileUrl: string;
};

export type RegisterJobMediaInput = {
  fileKey: string;
  fileType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  category: MediaCategory;
  caption?: string;
};

export type UpsertJobDamageReportInput = {
  severity: DamageSeverity;
  affectedAreas: AffectedAreasPayload;
  humanSummary?: string;
  estimatorNotes?: string;
};

export async function listJobs(input: {
  page?: number;
  pageSize?: number;
  status?: JobStatus;
  priority?: JobPriority;
  assignedEstimatorId?: string;
  assignedTechnicianId?: string;
  search?: string;
}) {
  const params = new URLSearchParams();

  if (input.page) params.set("page", String(input.page));
  if (input.pageSize) params.set("pageSize", String(input.pageSize));
  if (input.status) params.set("status", input.status);
  if (input.priority) params.set("priority", input.priority);
  if (input.assignedEstimatorId) params.set("assignedEstimatorId", input.assignedEstimatorId);
  if (input.assignedTechnicianId) params.set("assignedTechnicianId", input.assignedTechnicianId);
  if (input.search) params.set("search", input.search);

  const query = params.toString();
  return apiFetch<JobsListResponse>(`/api/jobs${query ? `?${query}` : ""}`);
}

export async function getJobOptions() {
  return apiFetch<JobOptionsResponse>("/api/jobs/options");
}

export async function createJob(input: CreateJobInput) {
  return apiFetch<JobResponse>("/api/jobs", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getJob(jobId: string) {
  return apiFetch<JobResponse>(`/api/jobs/${jobId}`);
}

export async function updateJob(jobId: string, input: UpdateJobInput) {
  return apiFetch<JobResponse>(`/api/jobs/${jobId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function updateJobStatus(jobId: string, input: UpdateJobStatusInput) {
  return apiFetch<JobResponse>(`/api/jobs/${jobId}/status`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function assignJob(jobId: string, input: AssignJobInput) {
  return apiFetch<JobResponse>(`/api/jobs/${jobId}/assign`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getJobTimeline(jobId: string) {
  return apiFetch<JobTimelineResponse>(`/api/jobs/${jobId}/timeline`);
}

export async function getJobDamageReport(jobId: string) {
  return apiFetch<JobDamageReportResponse>(`/api/jobs/${jobId}/damage-report`);
}

export async function upsertJobDamageReport(jobId: string, input: UpsertJobDamageReportInput) {
  return apiFetch<JobDamageReportResponse>(`/api/jobs/${jobId}/damage-report`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function approveJobDamageReport(jobId: string) {
  return apiFetch<JobDamageReportResponse>(`/api/jobs/${jobId}/damage-report/approve`, {
    method: "POST",
  });
}

export async function listJobMedia(jobId: string) {
  return apiFetch<JobMediaListResponse>(`/api/jobs/${jobId}/media`);
}

export async function listJobMediaReadUrls(jobId: string, input?: { imagesOnly?: boolean }) {
  const params = new URLSearchParams();

  if (input?.imagesOnly !== undefined) {
    params.set("imagesOnly", String(input.imagesOnly));
  }

  const query = params.toString();
  return apiFetch<JobMediaReadUrlsResponse>(
    `/api/jobs/${jobId}/media/read-urls${query ? `?${query}` : ""}`
  );
}

export async function getMediaReadUrl(mediaId: string) {
  return apiFetch<SignedMediaReadUrlResponse>(`/api/media/${mediaId}/read-url`);
}

export async function presignMediaUpload(input: PresignMediaUploadInput) {
  return apiFetch<PresignMediaUploadResponse>("/api/uploads/presign", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function registerJobMedia(jobId: string, input: RegisterJobMediaInput) {
  return apiFetch<{ media: JobMediaItem }>(`/api/jobs/${jobId}/media`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteJobMedia(mediaId: string) {
  return apiFetch<void>(`/api/media/${mediaId}`, {
    method: "DELETE",
    expectJson: false,
  });
}

export async function getAiIntakeSummary(jobId: string) {
  return apiFetch<AiIntakeSummaryResponse>(`/api/jobs/${jobId}/ai/intake-summary`);
}

export async function triggerAiIntakeSummary(jobId: string) {
  return apiFetch<{ queued: true; latestQueueJob: AiQueueJobSummary }>(
    `/api/jobs/${jobId}/ai/intake-summary`,
    {
      method: "POST",
    }
  );
}

export async function retryAiIntakeSummary(jobId: string) {
  return apiFetch<{ queued: true; latestQueueJob: AiQueueJobSummary }>(
    `/api/jobs/${jobId}/ai/intake-summary/retry`,
    {
      method: "POST",
    }
  );
}

export async function listAiRuns(jobId: string) {
  return apiFetch<AiRunsResponse>(`/api/jobs/${jobId}/ai/runs`);
}
