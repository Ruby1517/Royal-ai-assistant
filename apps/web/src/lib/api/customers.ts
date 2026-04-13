import { apiFetch } from "@/lib/api/client";

export type PreferredContactMethod = "sms" | "email" | "phone";

export type VehicleSummary = {
  id: string;
  customerId: string;
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  color: string | null;
  vin: string | null;
  plateNumber: string | null;
  insuranceCompany: string | null;
  claimNumber: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerSummary = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  preferredContactMethod: PreferredContactMethod;
  address: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  vehicleCount?: number;
};

export type CustomerDetail = CustomerSummary & {
  vehicles: VehicleSummary[];
};

export type CustomersListResponse = {
  customers: CustomerSummary[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type CustomerResponse = {
  customer: CustomerDetail;
};

export type CreateCustomerInput = {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  preferredContactMethod: PreferredContactMethod;
  address?: string;
  notes?: string;
};

export type UpdateCustomerInput = Partial<CreateCustomerInput>;

export async function listCustomers(input: { page?: number; pageSize?: number; search?: string }) {
  const params = new URLSearchParams();

  if (input.page) {
    params.set("page", String(input.page));
  }

  if (input.pageSize) {
    params.set("pageSize", String(input.pageSize));
  }

  if (input.search) {
    params.set("search", input.search);
  }

  const query = params.toString();
  return apiFetch<CustomersListResponse>(`/api/customers${query ? `?${query}` : ""}`);
}

export async function createCustomer(input: CreateCustomerInput) {
  return apiFetch<CustomerResponse>("/api/customers", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getCustomer(customerId: string) {
  return apiFetch<CustomerResponse>(`/api/customers/${customerId}`);
}

export async function updateCustomer(customerId: string, input: UpdateCustomerInput) {
  return apiFetch<CustomerResponse>(`/api/customers/${customerId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
