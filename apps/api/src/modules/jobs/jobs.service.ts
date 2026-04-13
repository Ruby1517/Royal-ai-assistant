import type {
  JobLifecycleStatus,
  JobPriority,
  JobSource,
  Prisma,
  PrismaClient,
  Role,
} from "@prisma/client";
import { HttpError } from "../../common/errors/http-error";

export const JOB_READ_ROLES: Role[] = ["owner", "manager", "front_desk", "estimator", "technician"];
export const JOB_WRITE_ROLES: Role[] = ["owner", "manager", "front_desk", "estimator"];
export const JOB_ASSIGN_ROLES: Role[] = ["owner", "manager", "front_desk"];
export const JOB_STATUS_ROLES: Role[] = [
  "owner",
  "manager",
  "front_desk",
  "estimator",
  "technician",
];

const ESTIMATOR_ASSIGNABLE_ROLES: Role[] = ["owner", "manager", "estimator"];
const TECHNICIAN_ASSIGNABLE_ROLES: Role[] = ["owner", "manager", "technician"];

export const ACTIVE_JOB_STATUSES: JobLifecycleStatus[] = [
  "new_lead",
  "scheduled",
  "vehicle_arrived",
  "inspection_complete",
  "estimate_prepared",
  "waiting_approval",
  "waiting_parts",
  "in_repair",
  "paint",
  "reassembly",
  "quality_check",
  "ready_for_pickup",
];

export const jobSummarySelect = {
  id: true,
  jobNumber: true,
  status: true,
  priority: true,
  source: true,
  scheduledAt: true,
  etaDate: true,
  actualCompletionDate: true,
  createdAt: true,
  updatedAt: true,
  assignedEstimatorId: true,
  assignedTechnicianId: true,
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
      vin: true,
    },
  },
  assignedEstimator: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
  assignedTechnician: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} satisfies Prisma.JobSelect;

export const jobDetailSelect = {
  ...jobSummarySelect,
  intakeNotes: true,
  aiIntakeSummary: true,
  createdById: true,
  createdBy: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
  customerId: true,
  vehicleId: true,
  customer: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      preferredContactMethod: true,
    },
  },
  vehicle: {
    select: {
      id: true,
      customerId: true,
      year: true,
      make: true,
      model: true,
      trim: true,
      color: true,
      vin: true,
      plateNumber: true,
      insuranceCompany: true,
      claimNumber: true,
    },
  },
} satisfies Prisma.JobSelect;

export const activityLogSelect = {
  id: true,
  action: true,
  entityType: true,
  entityId: true,
  metadata: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} satisfies Prisma.ActivityLogSelect;

type JobListFilters = {
  actorRole: Role;
  actorUserId: string;
  status?: JobLifecycleStatus;
  priority?: JobPriority;
  assignedEstimatorId?: string;
  assignedTechnicianId?: string;
  search?: string;
};

export function buildJobListWhere(filters: JobListFilters): Prisma.JobWhereInput {
  const where: Prisma.JobWhereInput = {};

  if (filters.actorRole === "technician") {
    where.assignedTechnicianId = filters.actorUserId;
  }

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.priority) {
    where.priority = filters.priority;
  }

  if (filters.assignedEstimatorId) {
    where.assignedEstimatorId = filters.assignedEstimatorId;
  }

  if (filters.assignedTechnicianId) {
    where.assignedTechnicianId = filters.assignedTechnicianId;
  }

  const search = filters.search?.trim();

  if (!search) {
    return where;
  }

  const tokens = search
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

  if (!tokens.length) {
    return where;
  }

  const tokenClauses = tokens.map(
    (token): Prisma.JobWhereInput => ({
      OR: [
        { jobNumber: { contains: token, mode: "insensitive" } },
        { customer: { firstName: { contains: token, mode: "insensitive" } } },
        { customer: { lastName: { contains: token, mode: "insensitive" } } },
        { customer: { phone: { contains: token, mode: "insensitive" } } },
        { vehicle: { plateNumber: { contains: token, mode: "insensitive" } } },
        { vehicle: { make: { contains: token, mode: "insensitive" } } },
        { vehicle: { model: { contains: token, mode: "insensitive" } } },
      ],
    })
  );

  return {
    AND: [where, ...tokenClauses],
  };
}

export function generateJobNumber(jobId: string, createdAt = new Date()) {
  const year = createdAt.getUTCFullYear();
  const suffix = jobId.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `RAC-${year}-${suffix}`;
}

export function validateJobStatusTransition(
  currentStatus: JobLifecycleStatus,
  nextStatus: JobLifecycleStatus
) {
  if (currentStatus === "closed" && nextStatus !== "closed") {
    throw new HttpError(400, "Closed jobs cannot be reopened in the MVP workflow.");
  }
}

export async function assertJobExists(prismaClient: Pick<PrismaClient, "job">, jobId: string) {
  const job = await prismaClient.job.findUnique({
    where: { id: jobId },
    select: { id: true },
  });

  if (!job) {
    throw new HttpError(404, "Job not found.");
  }
}

export async function assertCustomerVehicleMatch(
  prismaClient: Pick<PrismaClient, "customer" | "vehicle">,
  customerId: string,
  vehicleId: string
) {
  const [customer, vehicle] = await Promise.all([
    prismaClient.customer.findUnique({
      where: { id: customerId },
      select: { id: true },
    }),
    prismaClient.vehicle.findUnique({
      where: { id: vehicleId },
      select: { id: true, customerId: true },
    }),
  ]);

  if (!customer) {
    throw new HttpError(404, "Customer not found.");
  }

  if (!vehicle) {
    throw new HttpError(404, "Vehicle not found.");
  }

  if (vehicle.customerId !== customerId) {
    throw new HttpError(400, "Vehicle must belong to the selected customer.");
  }
}

export async function assertAssignableUser(
  prismaClient: Pick<PrismaClient, "user">,
  userId: string | null | undefined,
  assignmentType: "estimator" | "technician"
) {
  if (userId === undefined) {
    return null;
  }

  if (userId === null) {
    return null;
  }

  const user = await prismaClient.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    throw new HttpError(404, "Assigned user not found.");
  }

  const allowedRoles =
    assignmentType === "estimator" ? ESTIMATOR_ASSIGNABLE_ROLES : TECHNICIAN_ASSIGNABLE_ROLES;

  if (!allowedRoles.includes(user.role)) {
    throw new HttpError(
      400,
      assignmentType === "estimator"
        ? "Assigned estimator must be an active estimator, manager, or owner."
        : "Assigned technician must be an active technician, manager, or owner."
    );
  }

  return user;
}

export function assertJobReadAccess(
  actor: { id: string; role: Role },
  job: { assignedTechnicianId: string | null }
) {
  if (actor.role === "technician" && job.assignedTechnicianId !== actor.id) {
    throw new HttpError(403, "You do not have access to this job.");
  }
}

export function assertJobStatusAccess(
  actor: { id: string; role: Role },
  job: { assignedTechnicianId: string | null },
  nextStatus: JobLifecycleStatus
) {
  if (actor.role !== "technician") {
    return;
  }

  if (job.assignedTechnicianId !== actor.id) {
    throw new HttpError(403, "You can only update statuses for jobs assigned to you.");
  }

  if (nextStatus === "closed") {
    throw new HttpError(403, "Technicians cannot close jobs.");
  }
}

export function serializeActivityLog(log: {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Prisma.JsonValue;
  createdAt: Date;
  user?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
}) {
  return {
    ...log,
    createdAt: log.createdAt.toISOString(),
  };
}

export function serializeJob(job: {
  id: string;
  jobNumber: string;
  customerId?: string;
  vehicleId?: string;
  status: JobLifecycleStatus;
  priority: JobPriority;
  source: JobSource;
  intakeNotes?: string | null;
  aiIntakeSummary?: string | null;
  scheduledAt: Date | null;
  etaDate: Date | null;
  actualCompletionDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
  assignedEstimatorId: string | null;
  assignedTechnicianId: string | null;
  createdById?: string | null;
  customer?: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string | null;
    preferredContactMethod?: string;
  };
  vehicle?: {
    id: string;
    customerId?: string;
    year: number | null;
    make: string | null;
    model: string | null;
    trim?: string | null;
    color?: string | null;
    vin: string | null;
    plateNumber: string | null;
    insuranceCompany?: string | null;
    claimNumber?: string | null;
  };
  assignedEstimator?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
  assignedTechnician?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
  createdBy?: {
    id: string;
    fullName: string;
    role: Role;
  } | null;
}) {
  return {
    ...job,
    scheduledAt: job.scheduledAt?.toISOString() ?? null,
    etaDate: job.etaDate?.toISOString() ?? null,
    actualCompletionDate: job.actualCompletionDate?.toISOString() ?? null,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

export function buildJobCreatedMetadata(input: {
  jobNumber: string;
  customerId: string;
  vehicleId: string;
  status: JobLifecycleStatus;
  priority: JobPriority;
  source: JobSource;
}) {
  return {
    jobNumber: input.jobNumber,
    customerId: input.customerId,
    vehicleId: input.vehicleId,
    status: input.status,
    priority: input.priority,
    source: input.source,
  };
}

export function buildJobUpdateMetadata(
  before: {
    priority: JobPriority;
    source: JobSource;
    intakeNotes: string | null;
    scheduledAt: Date | null;
    etaDate: Date | null;
    actualCompletionDate: Date | null;
  },
  after: {
    priority: JobPriority;
    source: JobSource;
    intakeNotes: string | null;
    scheduledAt: Date | null;
    etaDate: Date | null;
    actualCompletionDate: Date | null;
  }
) {
  const changes: Record<string, { from: string | null; to: string | null }> = {};

  const pairs = [
    ["priority", before.priority, after.priority],
    ["source", before.source, after.source],
    ["intakeNotes", before.intakeNotes, after.intakeNotes],
    [
      "scheduledAt",
      before.scheduledAt?.toISOString() ?? null,
      after.scheduledAt?.toISOString() ?? null,
    ],
    ["etaDate", before.etaDate?.toISOString() ?? null, after.etaDate?.toISOString() ?? null],
    [
      "actualCompletionDate",
      before.actualCompletionDate?.toISOString() ?? null,
      after.actualCompletionDate?.toISOString() ?? null,
    ],
  ] as const;

  for (const [field, from, to] of pairs) {
    if (from !== to) {
      changes[field] = { from, to };
    }
  }

  return changes;
}

export function buildAssignmentMetadata(input: {
  previousEstimatorId: string | null;
  nextEstimatorId: string | null;
  previousTechnicianId: string | null;
  nextTechnicianId: string | null;
}) {
  return {
    assignedEstimatorId: {
      from: input.previousEstimatorId,
      to: input.nextEstimatorId,
    },
    assignedTechnicianId: {
      from: input.previousTechnicianId,
      to: input.nextTechnicianId,
    },
  };
}

export function buildStatusMetadata(input: {
  previousStatus: JobLifecycleStatus;
  nextStatus: JobLifecycleStatus;
}) {
  return {
    status: {
      from: input.previousStatus,
      to: input.nextStatus,
    },
  };
}
