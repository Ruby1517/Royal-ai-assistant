import { apiFetch } from "@/lib/api/client";

export type VehicleDetail = {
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
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string | null;
  };
};

export type VehicleResponse = {
  vehicle: VehicleDetail;
};

export type CreateVehicleInput = {
  customerId: string;
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  color?: string;
  vin?: string;
  plateNumber?: string;
  insuranceCompany?: string;
  claimNumber?: string;
};

export type UpdateVehicleInput = Omit<Partial<CreateVehicleInput>, "customerId">;

export async function createVehicle(input: CreateVehicleInput) {
  return apiFetch<VehicleResponse>("/api/vehicles", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getVehicle(vehicleId: string) {
  return apiFetch<VehicleResponse>(`/api/vehicles/${vehicleId}`);
}

export async function updateVehicle(vehicleId: string, input: UpdateVehicleInput) {
  return apiFetch<VehicleResponse>(`/api/vehicles/${vehicleId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
