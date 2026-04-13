import type { DamageSeverity, Prisma, Role } from "@prisma/client";
import type { DAMAGE_AREA_OPTIONS } from "./damage-report.schemas";

export const DAMAGE_REPORT_WRITE_ROLES: Role[] = ["owner", "manager", "estimator"];
export const DAMAGE_REPORT_APPROVE_ROLES: Role[] = ["owner", "manager", "estimator"];

export type DamageArea = (typeof DAMAGE_AREA_OPTIONS)[number];

export type AffectedAreasPayload = {
  areas: DamageArea[];
  otherText?: string;
};

export const damageReportSelect = {
  id: true,
  jobId: true,
  severity: true,
  affectedAreas: true,
  humanSummary: true,
  aiSummary: true,
  estimatorNotes: true,
  approvedById: true,
  approvedAt: true,
  createdAt: true,
  updatedAt: true,
  approvedBy: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} satisfies Prisma.DamageReportSelect;

export function serializeDamageReport(report: {
  id: string;
  jobId: string;
  severity: DamageSeverity | null;
  affectedAreas: Prisma.JsonValue | null;
  humanSummary: string | null;
  aiSummary: string | null;
  estimatorNotes: string | null;
  approvedById: string | null;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  approvedBy?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
}) {
  return {
    ...report,
    approvedAt: report.approvedAt?.toISOString() ?? null,
    createdAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
  };
}

export function buildDamageReportCreatedMetadata(input: {
  severity: DamageSeverity;
  affectedAreas: AffectedAreasPayload;
}): Prisma.InputJsonObject {
  return {
    severity: input.severity,
    affectedAreas: input.affectedAreas,
  };
}

export function buildDamageReportUpdateMetadata(
  before: {
    severity: DamageSeverity | null;
    affectedAreas: Prisma.JsonValue | null;
    humanSummary: string | null;
    estimatorNotes: string | null;
    approvedAt: Date | null;
  },
  after: {
    severity: DamageSeverity | null;
    affectedAreas: Prisma.JsonValue | null;
    humanSummary: string | null;
    estimatorNotes: string | null;
    approvedAt: Date | null;
  }
): Prisma.InputJsonObject {
  const changes: Record<string, Prisma.InputJsonValue> = {};

  if (before.severity !== after.severity) {
    changes.severity = {
      from: before.severity,
      to: after.severity,
    };
  }

  if (
    JSON.stringify(before.affectedAreas ?? null) !== JSON.stringify(after.affectedAreas ?? null)
  ) {
    changes.affectedAreas = {
      from: before.affectedAreas ?? null,
      to: after.affectedAreas ?? null,
    };
  }

  if (before.humanSummary !== after.humanSummary) {
    changes.humanSummary = {
      from: before.humanSummary,
      to: after.humanSummary,
    };
  }

  if (before.estimatorNotes !== after.estimatorNotes) {
    changes.estimatorNotes = {
      from: before.estimatorNotes,
      to: after.estimatorNotes,
    };
  }

  if (before.approvedAt && after.approvedAt === null) {
    changes.approvalReset = true;
  }

  return changes as Prisma.InputJsonObject;
}

export function buildDamageReportApprovedMetadata(input: {
  approvedById: string;
  approvedAt: Date;
}): Prisma.InputJsonObject {
  return {
    approvedById: input.approvedById,
    approvedAt: input.approvedAt.toISOString(),
  };
}
