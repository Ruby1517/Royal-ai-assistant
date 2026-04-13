import type { Request } from "express";

export function getCurrentUser(request: Request) {
  return request.auth?.user;
}
