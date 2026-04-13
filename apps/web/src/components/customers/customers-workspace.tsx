"use client";

import { CustomerForm } from "@/components/customers/customer-form";
import { useAuth } from "@/components/shared/auth-provider";
import { type CreateCustomerInput, createCustomer, listCustomers } from "@/lib/api/customers";
import { canManageCustomerRecords } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

export function CustomersWorkspace() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search);
  const canWrite = canManageCustomerRecords(user?.role);

  const customersQuery = useQuery({
    queryKey: ["customers", { page, search: deferredSearch }],
    queryFn: () => listCustomers({ page, pageSize: 8, search: deferredSearch }),
  });

  const createCustomerMutation = useMutation({
    mutationFn: (input: CreateCustomerInput) => createCustomer(input),
    onSuccess: async () => {
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_380px]">
      <section className="space-y-4">
        <div className="rounded-[2rem] border border-slate-200 bg-slate-50 p-5">
          <label
            className="mb-2 block text-sm font-medium text-slate-700"
            htmlFor="customer-search"
          >
            Search customers
          </label>
          <input
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-royal-500"
            id="customer-search"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by name, phone, or email"
            value={search}
          />
        </div>

        {customersQuery.isLoading ? (
          <StatusCard title="Loading customers" copy="Fetching the latest customer records." />
        ) : customersQuery.isError ? (
          <StatusCard
            title="Customers unavailable"
            copy={
              customersQuery.error instanceof Error
                ? customersQuery.error.message
                : "Customer records could not be loaded. Try again."
            }
          />
        ) : customersQuery.data?.customers.length ? (
          <div className="space-y-4">
            {customersQuery.data.customers.map((customer) => (
              <Link
                className="block rounded-[2rem] border border-slate-200 bg-white p-5 transition hover:border-royal-300 hover:shadow-halo"
                href={`/customers/${customer.id}`}
                key={customer.id}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-950">
                      {customer.firstName} {customer.lastName}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">{customer.phone}</p>
                    <p className="text-sm text-slate-500">{customer.email ?? "No email on file"}</p>
                  </div>
                  <span className="rounded-full bg-royal-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-royal-700">
                    {customer.vehicleCount ?? 0} vehicles
                  </span>
                </div>
              </Link>
            ))}

            <div className="flex items-center justify-between rounded-[2rem] border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-600">
              <span>
                Page {customersQuery.data.pagination.page} of{" "}
                {customersQuery.data.pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 disabled:opacity-50"
                  disabled={page >= customersQuery.data.pagination.totalPages}
                  onClick={() =>
                    setPage((current) =>
                      Math.min(customersQuery.data?.pagination.totalPages ?? current, current + 1)
                    )
                  }
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        ) : (
          <StatusCard
            title="No customers yet"
            copy="Create the first customer record to start connecting intake and vehicle workflows."
          />
        )}
      </section>

      <aside className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-2xl font-semibold text-slate-950">Create customer</h2>
        <p className="mt-2 text-sm text-slate-600">
          Capture the minimum contact information needed for intake and follow-up.
        </p>

        {canWrite ? (
          <div className="mt-6">
            <CustomerForm
              onSubmit={async (values) => {
                await createCustomerMutation.mutateAsync(values as CreateCustomerInput);
              }}
              submitLabel="Create customer"
            />
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            Your role can view customer records but cannot create or edit them.
          </p>
        )}
      </aside>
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
