export type UserRole = "admin" | "manager" | "advisor" | "technician" | "customer";

export type AuthUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuthSession = {
  accessToken: string;
  refreshToken?: string;
  expiresAt: string;
  user: AuthUser;
};

export type LoginInput = {
  email: string;
  password: string;
};
