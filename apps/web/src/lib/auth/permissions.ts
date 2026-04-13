import type { UserRole } from "@/lib/auth/types";

export const CUSTOMER_WRITE_ROLES: UserRole[] = ["owner", "manager", "front_desk", "estimator"];
export const JOB_WRITE_ROLES: UserRole[] = ["owner", "manager", "front_desk", "estimator"];
export const JOB_ASSIGN_ROLES: UserRole[] = ["owner", "manager", "front_desk"];
export const JOB_MEDIA_UPLOAD_ROLES: UserRole[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];
export const JOB_MEDIA_DELETE_ROLES: UserRole[] = ["owner", "manager", "front_desk"];
export const DAMAGE_REPORT_WRITE_ROLES: UserRole[] = ["owner", "manager", "estimator"];
export const DAMAGE_REPORT_APPROVE_ROLES: UserRole[] = ["owner", "manager", "estimator"];
export const ESTIMATE_WRITE_ROLES: UserRole[] = ["owner", "manager", "estimator"];
export const ESTIMATE_APPROVE_ROLES: UserRole[] = ["owner", "manager", "estimator"];
export const AI_INTAKE_SUMMARY_TRIGGER_ROLES: UserRole[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
];
export const MESSAGE_SEND_ROLES: UserRole[] = ["owner", "manager", "front_desk", "estimator"];
export const MANAGER_DASHBOARD_ROLES: UserRole[] = ["owner", "manager"];
export const TASK_WRITE_ROLES: UserRole[] = ["owner", "manager", "front_desk", "estimator"];
export const TASK_STATUS_UPDATE_ROLES: UserRole[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];

export function canManageCustomerRecords(role?: UserRole | null) {
  return role ? CUSTOMER_WRITE_ROLES.includes(role) : false;
}

export function canManageJobs(role?: UserRole | null) {
  return role ? JOB_WRITE_ROLES.includes(role) : false;
}

export function canAssignJobs(role?: UserRole | null) {
  return role ? JOB_ASSIGN_ROLES.includes(role) : false;
}

export function canUploadJobMedia(role?: UserRole | null) {
  return role ? JOB_MEDIA_UPLOAD_ROLES.includes(role) : false;
}

export function canDeleteJobMedia(role?: UserRole | null) {
  return role ? JOB_MEDIA_DELETE_ROLES.includes(role) : false;
}

export function canManageDamageReports(role?: UserRole | null) {
  return role ? DAMAGE_REPORT_WRITE_ROLES.includes(role) : false;
}

export function canApproveDamageReports(role?: UserRole | null) {
  return role ? DAMAGE_REPORT_APPROVE_ROLES.includes(role) : false;
}

export function canManageEstimates(role?: UserRole | null) {
  return role ? ESTIMATE_WRITE_ROLES.includes(role) : false;
}

export function canApproveEstimates(role?: UserRole | null) {
  return role ? ESTIMATE_APPROVE_ROLES.includes(role) : false;
}

export function canTriggerAiIntakeSummary(role?: UserRole | null) {
  return role ? AI_INTAKE_SUMMARY_TRIGGER_ROLES.includes(role) : false;
}

export function canSendMessages(role?: UserRole | null) {
  return role ? MESSAGE_SEND_ROLES.includes(role) : false;
}

export function canViewManagerDashboard(role?: UserRole | null) {
  return role ? MANAGER_DASHBOARD_ROLES.includes(role) : false;
}

export function canManageTasks(role?: UserRole | null) {
  return role ? TASK_WRITE_ROLES.includes(role) : false;
}

export function canUpdateTaskStatus(role?: UserRole | null) {
  return role ? TASK_STATUS_UPDATE_ROLES.includes(role) : false;
}
