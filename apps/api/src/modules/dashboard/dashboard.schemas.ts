import { z } from "zod";

export const dashboardWindowQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(30).default(7),
});

export const dashboardListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const dashboardHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).default(7),
});
