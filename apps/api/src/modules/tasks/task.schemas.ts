import { z } from "zod";

const optionalDateTime = z
  .union([z.string().min(1), z.literal(""), z.null()])
  .optional()
  .refine(
    (value) =>
      value === undefined ||
      value === null ||
      value === "" ||
      !Number.isNaN(new Date(value).getTime()),
    "Invalid due date."
  )
  .transform((value) => {
    if (value === undefined) {
      return undefined;
    }

    if (value === "" || value === null) {
      return null;
    }

    return value;
  });

const optionalText = z
  .union([z.string(), z.literal(""), z.null()])
  .optional()
  .transform((value) => {
    if (value === undefined) {
      return undefined;
    }

    if (value === "" || value === null) {
      return null;
    }

    return value.trim();
  });

export const taskIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: optionalText,
  assignedToUserId: z.string().uuid().nullable().optional(),
  status: z.enum(["todo", "in_progress", "blocked", "done"]).default("todo"),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  dueDate: optionalDateTime,
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(150).optional(),
    description: optionalText,
    assignedToUserId: z.string().uuid().nullable().optional(),
    priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
    dueDate: optionalDateTime,
  })
  .refine((input) => Object.keys(input).length > 0, {
    message: "At least one task field must be provided.",
  });

export const updateTaskStatusSchema = z.object({
  status: z.enum(["todo", "in_progress", "blocked", "done"]),
});

export const taskListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});
