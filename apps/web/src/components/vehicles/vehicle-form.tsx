"use client";

import type { CreateVehicleInput, UpdateVehicleInput } from "@/lib/api/vehicles";
import { useEffect, useId, useState } from "react";

type VehicleFormProps = {
  customerId?: string;
  initialValues?: Partial<CreateVehicleInput>;
  onSubmit: (values: CreateVehicleInput | UpdateVehicleInput) => Promise<void>;
  submitLabel: string;
};

type VehicleFormState = {
  year: string;
  make: string;
  model: string;
  trim: string;
  color: string;
  vin: string;
  plateNumber: string;
  insuranceCompany: string;
  claimNumber: string;
};

const emptyState: VehicleFormState = {
  year: "",
  make: "",
  model: "",
  trim: "",
  color: "",
  vin: "",
  plateNumber: "",
  insuranceCompany: "",
  claimNumber: "",
};

function toFormState(initialValues?: Partial<CreateVehicleInput>): VehicleFormState {
  return {
    ...emptyState,
    year: initialValues?.year ? String(initialValues.year) : "",
    make: initialValues?.make ?? "",
    model: initialValues?.model ?? "",
    trim: initialValues?.trim ?? "",
    color: initialValues?.color ?? "",
    vin: initialValues?.vin ?? "",
    plateNumber: initialValues?.plateNumber ?? "",
    insuranceCompany: initialValues?.insuranceCompany ?? "",
    claimNumber: initialValues?.claimNumber ?? "",
  };
}

export function VehicleForm({
  customerId,
  initialValues,
  onSubmit,
  submitLabel,
}: VehicleFormProps) {
  const [values, setValues] = useState<VehicleFormState>(() => toFormState(initialValues));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValues(toFormState(initialValues));
  }, [initialValues]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        ...(customerId ? { customerId } : {}),
        year: values.year ? Number(values.year) : undefined,
        make: values.make.trim() || undefined,
        model: values.model.trim() || undefined,
        trim: values.trim.trim() || undefined,
        color: values.color.trim() || undefined,
        vin: values.vin.trim() || undefined,
        plateNumber: values.plateNumber.trim() || undefined,
        insuranceCompany: values.insuranceCompany.trim() || undefined,
        claimNumber: values.claimNumber.trim() || undefined,
      };

      await onSubmit(payload);

      if (!initialValues) {
        setValues(emptyState);
      }
    } catch (submissionError) {
      setError(
        submissionError instanceof Error ? submissionError.message : "Unable to save vehicle."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid gap-4 md:grid-cols-3">
        <Field
          label="Year"
          onChange={(value) => setValues((current) => ({ ...current, year: value }))}
          type="number"
          value={values.year}
        />
        <Field
          label="Make"
          onChange={(value) => setValues((current) => ({ ...current, make: value }))}
          value={values.make}
        />
        <Field
          label="Model"
          onChange={(value) => setValues((current) => ({ ...current, model: value }))}
          value={values.model}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Field
          label="Trim"
          onChange={(value) => setValues((current) => ({ ...current, trim: value }))}
          value={values.trim}
        />
        <Field
          label="Color"
          onChange={(value) => setValues((current) => ({ ...current, color: value }))}
          value={values.color}
        />
        <Field
          label="Plate number"
          onChange={(value) => setValues((current) => ({ ...current, plateNumber: value }))}
          value={values.plateNumber}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="VIN"
          onChange={(value) => setValues((current) => ({ ...current, vin: value }))}
          value={values.vin}
        />
        <Field
          label="Insurance company"
          onChange={(value) => setValues((current) => ({ ...current, insuranceCompany: value }))}
          value={values.insuranceCompany}
        />
      </div>

      <Field
        label="Claim number"
        onChange={(value) => setValues((current) => ({ ...current, claimNumber: value }))}
        value={values.claimNumber}
      />

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <button
        className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
        disabled={submitting}
        type="submit"
      >
        {submitting ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
};

function Field({ label, value, onChange, type = "text" }: FieldProps) {
  const id = useId();

  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={id}>
        {label}
      </label>
      <input
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
    </div>
  );
}
