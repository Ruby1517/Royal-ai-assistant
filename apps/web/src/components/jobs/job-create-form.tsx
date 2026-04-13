"use client";

import { getCustomer } from "@/lib/api/customers";
import type { CreateJobInput, JobOptionsResponse, JobPriority, JobSource } from "@/lib/api/jobs";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";

type JobCreateFormProps = {
  options: JobOptionsResponse;
  onSubmit: (input: CreateJobInput) => Promise<void>;
};

type JobCreateFormState = {
  customerId: string;
  vehicleId: string;
  assignedEstimatorId: string;
  assignedTechnicianId: string;
  priority: JobPriority;
  source: JobSource;
  intakeNotes: string;
  scheduledAt: string;
  etaDate: string;
};

const emptyState: JobCreateFormState = {
  customerId: "",
  vehicleId: "",
  assignedEstimatorId: "",
  assignedTechnicianId: "",
  priority: "normal",
  source: "website",
  intakeNotes: "",
  scheduledAt: "",
  etaDate: "",
};

export function JobCreateForm({ options, onSubmit }: JobCreateFormProps) {
  const baseId = useId();
  const [values, setValues] = useState<JobCreateFormState>(emptyState);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const customerQuery = useQuery({
    queryKey: ["customer", values.customerId],
    queryFn: () => getCustomer(values.customerId),
    enabled: Boolean(values.customerId),
  });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        customerId: values.customerId,
        vehicleId: values.vehicleId,
        assignedEstimatorId: values.assignedEstimatorId || null,
        assignedTechnicianId: values.assignedTechnicianId || null,
        priority: values.priority,
        source: values.source,
        intakeNotes: values.intakeNotes.trim() || undefined,
        scheduledAt: values.scheduledAt || undefined,
        etaDate: values.etaDate || undefined,
      });
      setValues(emptyState);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error ? submissionError.message : "Unable to create job."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const selectedCustomerVehicles = customerQuery.data?.customer.vehicles ?? [];

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div>
        <label
          className="mb-2 block text-sm font-medium text-slate-700"
          htmlFor={`${baseId}-customer`}
        >
          Customer
        </label>
        <select
          className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
          id={`${baseId}-customer`}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              customerId: event.target.value,
              vehicleId: "",
            }))
          }
          required
          value={values.customerId}
        >
          <option value="">Select customer</option>
          {options.customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.firstName} {customer.lastName} · {customer.phone}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-medium text-slate-700"
          htmlFor={`${baseId}-vehicle`}
        >
          Vehicle
        </label>
        <select
          className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
          disabled={!values.customerId || customerQuery.isLoading}
          id={`${baseId}-vehicle`}
          onChange={(event) =>
            setValues((current) => ({ ...current, vehicleId: event.target.value }))
          }
          required
          value={values.vehicleId}
        >
          <option value="">
            {!values.customerId
              ? "Select a customer first"
              : customerQuery.isLoading
                ? "Loading vehicles..."
                : "Select vehicle"}
          </option>
          {selectedCustomerVehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ") ||
                "Vehicle record"}
              {vehicle.plateNumber ? ` · ${vehicle.plateNumber}` : ""}
            </option>
          ))}
        </select>
        {values.customerId && customerQuery.isError ? (
          <p className="mt-2 text-sm text-rose-700">
            {customerQuery.error instanceof Error
              ? customerQuery.error.message
              : "Customer vehicles could not be loaded."}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id={`${baseId}-priority`}
          label="Priority"
          onChange={(value) =>
            setValues((current) => ({ ...current, priority: value as JobPriority }))
          }
          options={options.priorityOptions.map((priority) => ({
            value: priority,
            label: priority.replace("_", " "),
          }))}
          value={values.priority}
        />
        <SelectField
          id={`${baseId}-source`}
          label="Source"
          onChange={(value) => setValues((current) => ({ ...current, source: value as JobSource }))}
          options={options.sourceOptions.map((source) => ({
            value: source,
            label: source.replace("_", " "),
          }))}
          value={values.source}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id={`${baseId}-estimator`}
          label="Assigned estimator"
          onChange={(value) => setValues((current) => ({ ...current, assignedEstimatorId: value }))}
          options={[
            { value: "", label: "Unassigned" },
            ...options.estimators.map((user) => ({
              value: user.id,
              label: `${user.fullName} · ${user.role.replace("_", " ")}`,
            })),
          ]}
          value={values.assignedEstimatorId}
        />
        <SelectField
          id={`${baseId}-technician`}
          label="Assigned technician"
          onChange={(value) =>
            setValues((current) => ({ ...current, assignedTechnicianId: value }))
          }
          options={[
            { value: "", label: "Unassigned" },
            ...options.technicians.map((user) => ({
              value: user.id,
              label: `${user.fullName} · ${user.role.replace("_", " ")}`,
            })),
          ]}
          value={values.assignedTechnicianId}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id={`${baseId}-scheduled-at`}
          label="Scheduled at"
          onChange={(value) => setValues((current) => ({ ...current, scheduledAt: value }))}
          type="datetime-local"
          value={values.scheduledAt}
        />
        <Field
          id={`${baseId}-eta-date`}
          label="ETA date"
          onChange={(value) => setValues((current) => ({ ...current, etaDate: value }))}
          type="date"
          value={values.etaDate}
        />
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-medium text-slate-700"
          htmlFor={`${baseId}-intake-notes`}
        >
          Intake notes
        </label>
        <textarea
          className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
          id={`${baseId}-intake-notes`}
          onChange={(event) =>
            setValues((current) => ({ ...current, intakeNotes: event.target.value }))
          }
          value={values.intakeNotes}
        />
      </div>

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
        {submitting ? "Creating..." : "Create job"}
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div className="min-w-0">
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

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={id}>
        {label}
      </label>
      <select
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {options.map((option) => (
          <option key={option.value || option.label} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
