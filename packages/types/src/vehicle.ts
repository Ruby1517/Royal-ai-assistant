export type Vehicle = {
  id: string;
  customerId: string;
  vin?: string;
  plateNumber?: string;
  make: string;
  model: string;
  year: number;
  color?: string;
  mileage?: number;
  createdAt: string;
  updatedAt: string;
};

export type VehicleDamageArea =
  | "front_bumper"
  | "rear_bumper"
  | "hood"
  | "roof"
  | "driver_side"
  | "passenger_side"
  | "windshield"
  | "wheel";
