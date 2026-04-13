import { z } from "zod";

const amountSchema = z.coerce.number().finite().min(0).max(1_000_000);

export const estimateIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createEstimateSchema = z.object({
  laborAmount: amountSchema.optional().default(0),
  partsAmount: amountSchema.optional().default(0),
  paintAmount: amountSchema.optional().default(0),
  otherAmount: amountSchema.optional().default(0),
  summary: z.string().trim().max(10_000).optional(),
});

export const updateEstimateSchema = z
  .object({
    laborAmount: amountSchema.optional(),
    partsAmount: amountSchema.optional(),
    paintAmount: amountSchema.optional(),
    otherAmount: amountSchema.optional(),
    summary: z.string().trim().max(10_000).optional(),
  })
  .refine(
    (value) =>
      value.laborAmount !== undefined ||
      value.partsAmount !== undefined ||
      value.paintAmount !== undefined ||
      value.otherAmount !== undefined ||
      value.summary !== undefined,
    {
      message: "At least one estimate field must be provided.",
    }
  );
