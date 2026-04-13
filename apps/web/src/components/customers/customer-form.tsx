"use client";

import type {
  CreateCustomerInput,
  PreferredContactMethod,
  UpdateCustomerInput,
} from "@/lib/api/customers";
import { useEffect, useId, useState } from "react";

type CustomerFormProps = {
  initialValues?: Partial<CreateCustomerInput>;
  onSubmit: (values: CreateCustomerInput | UpdateCustomerInput) => Promise<void>;
  submitLabel: string;
};

type CustomerFormState = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  preferredContactMethod: PreferredContactMethod;
  address: string;
  notes: string;
};

const emptyState: CustomerFormState = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  preferredContactMethod: "sms",
  address: "",
  notes: "",
};

function toFormState(initialValues?: Partial<CreateCustomerInput>): CustomerFormState {
  return {
    ...emptyState,
    ...initialValues,
    email: initialValues?.email ?? "",
    address: initialValues?.address ?? "",
    notes: initialValues?.notes ?? "",
    preferredContactMethod: initialValues?.preferredContactMethod ?? "sms",
  };
}

export function CustomerForm({ initialValues, onSubmit, submitLabel }: CustomerFormProps) {
  const [values, setValues] = useState<CustomerFormState>(() => toFormState(initialValues));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preferredContactId = useId();
  const notesId = useId();

  useEffect(() => {
    setValues(toFormState(initialValues));
  }, [initialValues]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        phone: values.phone.trim(),
        email: values.email.trim() || undefined,
        preferredContactMethod: values.preferredContactMethod,
        address: values.address.trim() || undefined,
        notes: values.notes.trim() || undefined,
      });

      if (!initialValues) {
        setValues(emptyState);
      }
    } catch (submissionError) {
      setError(
        submissionError instanceof Error ? submissionError.message : "Unable to save customer."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="First name"
          onChange={(value) => setValues((current) => ({ ...current, firstName: value }))}
          required
          value={values.firstName}
        />
        <Field
          label="Last name"
          onChange={(value) => setValues((current) => ({ ...current, lastName: value }))}
          required
          value={values.lastName}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="Phone"
          onChange={(value) => setValues((current) => ({ ...current, phone: value }))}
          required
          value={values.phone}
        />
        <Field
          label="Email"
          onChange={(value) => setValues((current) => ({ ...current, email: value }))}
          type="email"
          value={values.email}
        />
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-medium text-slate-700"
          htmlFor={preferredContactId}
        >
          Preferred contact method
        </label>
        <select
          className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
          id={preferredContactId}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              preferredContactMethod: event.target.value as PreferredContactMethod,
            }))
          }
          value={values.preferredContactMethod}
        >
          <option value="sms">SMS</option>
          <option value="email">Email</option>
          <option value="phone">Phone</option>
        </select>
      </div>

      <Field
        label="Address"
        onChange={(value) => setValues((current) => ({ ...current, address: value }))}
        value={values.address}
      />

      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={notesId}>
          Notes
        </label>
        <textarea
          className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
          id={notesId}
          onChange={(event) => setValues((current) => ({ ...current, notes: event.target.value }))}
          value={values.notes}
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
        {submitting ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
};

function Field({ label, value, onChange, required = false, type = "text" }: FieldProps) {
  const id = useId();

  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </label>
      <input
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        type={type}
        value={value}
      />
    </div>
  );
}
