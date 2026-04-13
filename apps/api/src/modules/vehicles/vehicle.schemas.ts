import { z } from "zod";

const nullableTrimmedString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null));

const optionalYear = z.coerce
  .number()
  .int()
  .min(1900)
  .max(new Date().getFullYear() + 1)
  .optional()
  .nullable();

export const vehicleIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const vehicleFieldsSchema = z.object({
  customerId: z.string().uuid(),
  year: optionalYear,
  make: nullableTrimmedString,
  model: nullableTrimmedString,
  trim: nullableTrimmedString,
  color: nullableTrimmedString,
  vin: nullableTrimmedString,
  plateNumber: nullableTrimmedString,
  insuranceCompany: nullableTrimmedString,
  claimNumber: nullableTrimmedString,
});

export const createVehicleSchema = vehicleFieldsSchema.refine(
  (value) =>
    value.year !== undefined && value.year !== null
      ? true
      : Boolean(value.make || value.model || value.vin || value.plateNumber),
  {
    message: "Add at least a year, make, model, VIN, or plate number.",
  }
);

export const updateVehicleSchema = vehicleFieldsSchema
  .omit({ customerId: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required.",
  });
