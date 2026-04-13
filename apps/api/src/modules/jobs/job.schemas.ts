import { JobLifecycleStatus, JobPriority, JobSource } from "@prisma/client";
import { z } from "zod";

const optionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const nullableTrimmedString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null));

const optionalDateTime = z.coerce.date().optional().nullable();
const optionalDateOnly = z.coerce.date().optional().nullable();

export const jobIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const jobsListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  status: z.nativeEnum(JobLifecycleStatus).optional(),
  priority: z.nativeEnum(JobPriority).optional(),
  assignedEstimatorId: z.string().uuid().optional(),
  assignedTechnicianId: z.string().uuid().optional(),
  search: optionalTrimmedString,
});

export const createJobSchema = z.object({
  customerId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  assignedEstimatorId: z.string().uuid().optional().nullable(),
  assignedTechnicianId: z.string().uuid().optional().nullable(),
  status: z.nativeEnum(JobLifecycleStatus).default(JobLifecycleStatus.new_lead),
  priority: z.nativeEnum(JobPriority).default(JobPriority.normal),
  source: z.nativeEnum(JobSource).default(JobSource.website),
  intakeNotes: nullableTrimmedString,
  scheduledAt: optionalDateTime,
  etaDate: optionalDateOnly,
  actualCompletionDate: optionalDateOnly,
});

export const updateJobSchema = z
  .object({
    priority: z.nativeEnum(JobPriority).optional(),
    source: z.nativeEnum(JobSource).optional(),
    intakeNotes: nullableTrimmedString,
    scheduledAt: optionalDateTime,
    etaDate: optionalDateOnly,
    actualCompletionDate: optionalDateOnly,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required.",
  });

export const updateJobStatusSchema = z.object({
  status: z.nativeEnum(JobLifecycleStatus),
});

export const assignJobSchema = z
  .object({
    assignedEstimatorId: z.string().uuid().optional().nullable(),
    assignedTechnicianId: z.string().uuid().optional().nullable(),
  })
  .refine(
    (value) => value.assignedEstimatorId !== undefined || value.assignedTechnicianId !== undefined,
    {
      message: "Provide at least one assignment field.",
    }
  );
