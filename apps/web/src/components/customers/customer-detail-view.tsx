"use client";

import { CustomerForm } from "@/components/customers/customer-form";
import { useAuth } from "@/components/shared/auth-provider";
import {
  type CreateCustomerInput,
  type UpdateCustomerInput,
  getCustomer,
  updateCustomer,
} from "@/lib/api/customers";
import { type CreateVehicleInput, createVehicle } from "@/lib/api/vehicles";
import { canManageCustomerRecords } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { VehicleForm } from "../vehicles/vehicle-form";

type CustomerDetailViewProps = {
  customerId: string;
};

export function CustomerDetailView({ customerId }: CustomerDetailViewProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canWrite = canManageCustomerRecords(user?.role);
  const customerQuery = useQuery({
    queryKey: ["customer", customerId],
    queryFn: () => getCustomer(customerId),
  });

  const updateCustomerMutation = useMutation({
    mutationFn: (input: UpdateCustomerInput) => updateCustomer(customerId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });

  const createVehicleMutation = useMutation({
    mutationFn: (input: CreateVehicleInput) => createVehicle(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });

  if (customerQuery.isLoading) {
    return <StatusCard title="Loading customer" copy="Fetching customer and vehicle details." />;
  }

  if (customerQuery.isError || !customerQuery.data) {
    return (
      <StatusCard
        title="Customer unavailable"
        copy={
          customerQuery.error instanceof Error
            ? customerQuery.error.message
            : "This record could not be loaded. Check the identifier or try again."
        }
      />
    );
  }

  const { customer } = customerQuery.data;

  return (
    <div className="space-y-6">
      <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.22em] text-royal-700">Customer record</p>
            <h2 className="mt-2 text-3xl font-semibold text-slate-950">
              {customer.firstName} {customer.lastName}
            </h2>
            <p className="mt-2 text-sm text-slate-600">{customer.phone}</p>
            <p className="text-sm text-slate-600">{customer.email ?? "No email on file"}</p>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-royal-700">
            {customer.vehicles.length} linked vehicles
          </span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <section className="rounded-[2rem] border border-slate-200 bg-white p-6">
          <h3 className="text-2xl font-semibold text-slate-950">Edit customer</h3>
          <p className="mt-2 text-sm text-slate-600">
            Keep the record current for intake, estimates, and customer communication.
          </p>

          {canWrite ? (
            <div className="mt-6">
              <CustomerForm
                initialValues={customer as Partial<CreateCustomerInput>}
                onSubmit={async (values) => {
                  await updateCustomerMutation.mutateAsync(values as UpdateCustomerInput);
                }}
                submitLabel="Save customer"
              />
            </div>
          ) : (
            <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              Your role has read-only access to customer details.
            </p>
          )}
        </section>

        <section className="space-y-6">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
            <h3 className="text-2xl font-semibold text-slate-950">Vehicles</h3>
            <div className="mt-5 space-y-3">
              {customer.vehicles.length ? (
                customer.vehicles.map((vehicle) => (
                  <Link
                    className="block rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 transition hover:border-royal-300"
                    href={`/vehicles/${vehicle.id}`}
                    key={vehicle.id}
                  >
                    <p className="font-medium text-slate-950">
                      {[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ") ||
                        "Vehicle record"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {vehicle.plateNumber || vehicle.vin || "No plate or VIN recorded yet"}
                    </p>
                  </Link>
                ))
              ) : (
                <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
                  No vehicles linked to this customer yet.
                </p>
              )}
            </div>
          </div>

          {canWrite ? (
            <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
              <h3 className="text-2xl font-semibold text-slate-950">Add vehicle</h3>
              <p className="mt-2 text-sm text-slate-600">
                Capture as much information as intake currently has without forcing unknown fields.
              </p>
              <div className="mt-6">
                <VehicleForm
                  customerId={customerId}
                  onSubmit={async (values) => {
                    await createVehicleMutation.mutateAsync(values as CreateVehicleInput);
                  }}
                  submitLabel="Create vehicle"
                />
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function StatusCard({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
      <h2 className="text-2xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-3 text-slate-600">{copy}</p>
    </div>
  );
}
