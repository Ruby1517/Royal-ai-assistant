import { apiFetch } from "@/lib/api/client";
import type { AuthUser } from "./types";

type AuthResponse = {
  user: AuthUser;
};

export async function login(input: { email: string; password: string }) {
  return apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getCurrentUser() {
  return apiFetch<AuthResponse>("/auth/me");
}

export async function logout() {
  return apiFetch<void>("/auth/logout", {
    method: "POST",
    expectJson: false,
  });
}
