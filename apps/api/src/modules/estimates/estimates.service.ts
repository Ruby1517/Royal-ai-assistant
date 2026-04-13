import type { EstimateStatus, Prisma, Role } from "@prisma/client";
import { HttpError } from "../../common/errors/http-error";

export const ESTIMATE_READ_ROLES: Role[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];
export const ESTIMATE_WRITE_ROLES: Role[] = ["owner", "manager", "estimator"];
export const ESTIMATE_APPROVE_ROLES: Role[] = ["owner", "manager", "estimator"];

export const estimateListSelect = {
  id: true,
  jobId: true,
  estimateNumber: true,
  status: true,
  laborAmount: true,
  partsAmount: true,
  paintAmount: true,
  otherAmount: true,
  totalAmount: true,
  summary: true,
  version: true,
  createdById: true,
  approvedById: true,
  approvedAt: true,
  createdAt: true,
  updatedAt: true,
  createdBy: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
  approvedBy: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} satisfies Prisma.EstimateSelect;

export const estimateDetailSelect = {
  ...estimateListSelect,
  job: {
    select: {
      id: true,
      jobNumber: true,
      status: true,
      priority: true,
      customer: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
        },
      },
      vehicle: {
        select: {
          id: true,
          year: true,
          make: true,
          model: true,
          plateNumber: true,
        },
      },
      assignedTechnicianId: true,
    },
  },
} satisfies Prisma.EstimateSelect;

export function serializeEstimate(estimate: {
  id: string;
  jobId: string;
  estimateNumber: string;
  status: EstimateStatus;
  laborAmount: Prisma.Decimal;
  partsAmount: Prisma.Decimal;
  paintAmount: Prisma.Decimal;
  otherAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  summary: string | null;
  version: number;
  createdById: string | null;
  approvedById: string | null;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
  approvedBy?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
  job?: {
    id: string;
    jobNumber: string;
    status: string;
    priority: string;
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
  } | null;
}) {
  return {
    ...estimate,
    laborAmount: decimalToNumber(estimate.laborAmount),
    partsAmount: decimalToNumber(estimate.partsAmount),
    paintAmount: decimalToNumber(estimate.paintAmount),
    otherAmount: decimalToNumber(estimate.otherAmount),
    totalAmount: decimalToNumber(estimate.totalAmount),
    approvedAt: estimate.approvedAt?.toISOString() ?? null,
    createdAt: estimate.createdAt.toISOString(),
    updatedAt: estimate.updatedAt.toISOString(),
  };
}

export function normalizeMoneyInput(value: number) {
  return Math.round(value * 100);
}

export function formatMoneyFromCents(cents: number) {
  return (cents / 100).toFixed(2);
}

export function calculateEstimateTotals(input: {
  laborAmount?: number;
  partsAmount?: number;
  paintAmount?: number;
  otherAmount?: number;
}) {
  const laborCents = normalizeMoneyInput(input.laborAmount ?? 0);
  const partsCents = normalizeMoneyInput(input.partsAmount ?? 0);
  const paintCents = normalizeMoneyInput(input.paintAmount ?? 0);
  const otherCents = normalizeMoneyInput(input.otherAmount ?? 0);
  const totalCents = laborCents + partsCents + paintCents + otherCents;

  return {
    laborAmount: formatMoneyFromCents(laborCents),
    partsAmount: formatMoneyFromCents(partsCents),
    paintAmount: formatMoneyFromCents(paintCents),
    otherAmount: formatMoneyFromCents(otherCents),
    totalAmount: formatMoneyFromCents(totalCents),
  };
}

export function buildEstimateNumber(jobNumber: string, version: number) {
  return `${jobNumber}-EST-V${String(version).padStart(2, "0")}`;
}

export function buildEstimateCreatedMetadata(input: {
  estimateId: string;
  estimateNumber: string;
  version: number;
  status: EstimateStatus;
  totalAmount: string;
}) {
  return {
    estimateId: input.estimateId,
    estimateNumber: input.estimateNumber,
    version: input.version,
    status: input.status,
    totalAmount: input.totalAmount,
  } satisfies Prisma.InputJsonObject;
}

export function buildEstimateUpdateMetadata(
  before: {
    laborAmount: Prisma.Decimal;
    partsAmount: Prisma.Decimal;
    paintAmount: Prisma.Decimal;
    otherAmount: Prisma.Decimal;
    totalAmount: Prisma.Decimal;
    summary: string | null;
  },
  after: {
    laborAmount: Prisma.Decimal;
    partsAmount: Prisma.Decimal;
    paintAmount: Prisma.Decimal;
    otherAmount: Prisma.Decimal;
    totalAmount: Prisma.Decimal;
    summary: string | null;
  }
) {
  const changes: Record<string, Prisma.InputJsonValue> = {};

  compareDecimalChange(changes, "laborAmount", before.laborAmount, after.laborAmount);
  compareDecimalChange(changes, "partsAmount", before.partsAmount, after.partsAmount);
  compareDecimalChange(changes, "paintAmount", before.paintAmount, after.paintAmount);
  compareDecimalChange(changes, "otherAmount", before.otherAmount, after.otherAmount);
  compareDecimalChange(changes, "totalAmount", before.totalAmount, after.totalAmount);

  if (before.summary !== after.summary) {
    changes.summary = {
      from: before.summary,
      to: after.summary,
    };
  }

  return changes as Prisma.InputJsonObject;
}

export function buildEstimateApprovedMetadata(input: {
  estimateId: string;
  estimateNumber: string;
  approvedById: string;
  approvedAt: Date;
}) {
  return {
    estimateId: input.estimateId,
    estimateNumber: input.estimateNumber,
    approvedById: input.approvedById,
    approvedAt: input.approvedAt.toISOString(),
  } satisfies Prisma.InputJsonObject;
}

export function buildEstimateSupersededMetadata(input: {
  estimateId: string;
  estimateNumber: string;
  replacementEstimateId: string;
  replacementEstimateNumber: string;
}) {
  return {
    estimateId: input.estimateId,
    estimateNumber: input.estimateNumber,
    replacementEstimateId: input.replacementEstimateId,
    replacementEstimateNumber: input.replacementEstimateNumber,
  } satisfies Prisma.InputJsonObject;
}

export function assertEstimateEditable(status: EstimateStatus) {
  if (status !== "draft") {
    throw new HttpError(400, "Only draft estimates can be edited. Create a new version instead.");
  }
}

export function buildEstimatePrefillSummary(input: {
  intakeNotes?: string | null;
  damageReportHumanSummary?: string | null;
  aiNarrativeSummary?: string | null;
}) {
  const sections = [
    input.intakeNotes?.trim() ? `Intake notes:\n${input.intakeNotes.trim()}` : null,
    input.damageReportHumanSummary?.trim()
      ? `Damage report:\n${input.damageReportHumanSummary.trim()}`
      : null,
    input.aiNarrativeSummary?.trim()
      ? `AI intake draft:\n${input.aiNarrativeSummary.trim()}`
      : null,
  ].filter(Boolean);

  return sections.length ? sections.join("\n\n") : null;
}

export function decimalToNumber(value: Prisma.Decimal) {
  return Number(value.toString());
}

function compareDecimalChange(
  changes: Record<string, Prisma.InputJsonValue>,
  key: string,
  before: Prisma.Decimal,
  after: Prisma.Decimal
) {
  if (before.toString() !== after.toString()) {
    changes[key] = {
      from: decimalToNumber(before),
      to: decimalToNumber(after),
    };
  }
}
