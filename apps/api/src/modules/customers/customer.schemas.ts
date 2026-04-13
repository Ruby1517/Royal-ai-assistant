import { PreferredContactMethod } from "@prisma/client";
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

export const customerListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: optionalTrimmedString,
});

export const customerIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createCustomerSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(1).max(30),
  email: z
    .string()
    .trim()
    .email()
    .max(150)
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
  preferredContactMethod: z.nativeEnum(PreferredContactMethod).default(PreferredContactMethod.sms),
  address: nullableTrimmedString,
  notes: nullableTrimmedString,
});

export const updateCustomerSchema = createCustomerSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required.",
  });
