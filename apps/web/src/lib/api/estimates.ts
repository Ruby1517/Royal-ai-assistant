import { apiFetch } from "@/lib/api/client";
import type { JobPriority, JobStaffSummary, JobStatus } from "@/lib/api/jobs";

export type EstimateStatus = "draft" | "approved" | "superseded";

export type EstimateSummary = {
  id: string;
  jobId: string;
  estimateNumber: string;
  status: EstimateStatus;
  laborAmount: number;
  partsAmount: number;
  paintAmount: number;
  otherAmount: number;
  totalAmount: number;
  summary: string | null;
  version: number;
  createdById: string | null;
  approvedById: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: JobStaffSummary | null;
  approvedBy: JobStaffSummary | null;
};

export type EstimateDetail = EstimateSummary & {
  job: {
    id: string;
    jobNumber: string;
    status: JobStatus;
    priority: JobPriority;
    assignedTechnicianId: string | null;
    customer: {
      id: string;
      firstName: string;
      lastName: string;
      phone: string;
    };
    vehicle: {
      id: string;
      year: number | null;
      make: string | null;
      model: string | null;
      plateNumber: string | null;
    };
  };
};

export type EstimateResponse = {
  estimate: EstimateDetail | EstimateSummary;
};

export type JobEstimatesResponse = {
  estimates: EstimateSummary[];
};

export type CreateEstimateInput = {
  laborAmount?: number;
  partsAmount?: number;
  paintAmount?: number;
  otherAmount?: number;
  summary?: string;
};

export type UpdateEstimateInput = CreateEstimateInput;

export async function listJobEstimates(jobId: string) {
  return apiFetch<JobEstimatesResponse>(`/api/jobs/${jobId}/estimates`);
}

export async function createEstimate(jobId: string, input: CreateEstimateInput) {
  return apiFetch<EstimateResponse>(`/api/jobs/${jobId}/estimates`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getEstimate(estimateId: string) {
  return apiFetch<{ estimate: EstimateDetail }>(`/api/estimates/${estimateId}`);
}

export async function updateEstimate(estimateId: string, input: UpdateEstimateInput) {
  return apiFetch<{ estimate: EstimateDetail }>(`/api/estimates/${estimateId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function approveEstimate(estimateId: string) {
  return apiFetch<{ estimate: EstimateDetail }>(`/api/estimates/${estimateId}/approve`, {
    method: "POST",
  });
}

export async function createEstimateVersion(estimateId: string) {
  return apiFetch<{ estimate: EstimateDetail }>(`/api/estimates/${estimateId}/new-version`, {
    method: "POST",
  });
}
