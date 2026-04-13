export type UserRole = "owner" | "manager" | "front_desk" | "estimator" | "technician";

export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";
