import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/http-error";

export function requireRoles(...allowedRoles: Role[]) {
  return (request: Request, _response: Response, next: NextFunction) => {
    const user = request.auth?.user;

    if (!user) {
      next(new HttpError(401, "Authentication required."));
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      next(new HttpError(403, "You do not have access to this resource."));
      return;
    }

    next();
  };
}
