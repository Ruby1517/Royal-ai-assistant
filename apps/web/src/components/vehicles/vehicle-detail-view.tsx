"use client";

import { useAuth } from "@/components/shared/auth-provider";
import { VehicleForm } from "@/components/vehicles/vehicle-form";
import { type UpdateVehicleInput, getVehicle, updateVehicle } from "@/lib/api/vehicles";
import { canManageCustomerRecords } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";

type VehicleDetailViewProps = {
  vehicleId: string;
};

export function VehicleDetailView({ vehicleId }: VehicleDetailViewProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canWrite = canManageCustomerRecords(user?.role);
  const vehicleQuery = useQuery({
    queryKey: ["vehicle", vehicleId],
    queryFn: () => getVehicle(vehicleId),
  });

  const updateVehicleMutation = useMutation({
    mutationFn: (input: UpdateVehicleInput) => updateVehicle(vehicleId, input),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] });
      await queryClient.invalidateQueries({ queryKey: ["customer", data.vehicle.customer.id] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });

  if (vehicleQuery.isLoading) {
    return <StatusCard title="Loading vehicle" copy="Fetching linked vehicle details." />;
  }

  if (vehicleQuery.isError || !vehicleQuery.data) {
    return (
      <StatusCard
        title="Vehicle unavailable"
        copy={
          vehicleQuery.error instanceof Error
            ? vehicleQuery.error.message
            : "This vehicle record could not be loaded. Check the identifier or try again."
        }
      />
    );
  }

  const { vehicle } = vehicleQuery.data;
  const initialValues = {
    year: vehicle.year ?? undefined,
    make: vehicle.make ?? undefined,
    model: vehicle.model ?? undefined,
    trim: vehicle.trim ?? undefined,
    color: vehicle.color ?? undefined,
    vin: vehicle.vin ?? undefined,
    plateNumber: vehicle.plateNumber ?? undefined,
    insuranceCompany: vehicle.insuranceCompany ?? undefined,
    claimNumber: vehicle.claimNumber ?? undefined,
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <section className="rounded-[2rem] border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.22em] text-royal-700">Vehicle record</p>
            <h2 className="mt-2 text-3xl font-semibold text-slate-950">
              {[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ") ||
                "Vehicle detail"}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {vehicle.plateNumber || vehicle.vin || "No plate or VIN recorded"}
            </p>
          </div>

          <Link
            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            href={`/customers/${vehicle.customer.id}`}
          >
            Back to customer
          </Link>
        </div>

        <div className="mt-6 rounded-[2rem] border border-slate-200 bg-slate-50 p-5">
          <p className="text-sm uppercase tracking-[0.18em] text-slate-500">Linked customer</p>
          <h3 className="mt-2 text-xl font-semibold text-slate-950">
            {vehicle.customer.firstName} {vehicle.customer.lastName}
          </h3>
          <p className="mt-1 text-sm text-slate-500">{vehicle.customer.phone}</p>
          <p className="text-sm text-slate-500">{vehicle.customer.email ?? "No email on file"}</p>
        </div>
      </section>

      <section className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
        <h3 className="text-2xl font-semibold text-slate-950">Edit vehicle</h3>
        <p className="mt-2 text-sm text-slate-600">
          Keep the intake record current as more vehicle information becomes available.
        </p>

        {canWrite ? (
          <div className="mt-6">
            <VehicleForm
              initialValues={initialValues}
              onSubmit={async (values) => {
                await updateVehicleMutation.mutateAsync(values as UpdateVehicleInput);
              }}
              submitLabel="Save vehicle"
            />
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            Your role has read-only access to vehicle records.
          </p>
        )}
      </section>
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
