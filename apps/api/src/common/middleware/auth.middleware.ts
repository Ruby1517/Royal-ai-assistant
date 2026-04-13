import type { NextFunction, Request, Response } from "express";
import { prisma } from "../../db/prisma";
import { getAuthTokenFromRequest, verifyAuthToken } from "../../modules/auth/auth.service";
import { HttpError } from "../errors/http-error";

export async function requireAuth(request: Request, _response: Response, next: NextFunction) {
  try {
    const token = getAuthTokenFromRequest(request);

    if (!token) {
      next(new HttpError(401, "Authentication required."));
      return;
    }

    const payload = verifyAuthToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || !user.isActive) {
      next(new HttpError(401, "Authentication required."));
      return;
    }

    request.auth = {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        isActive: user.isActive,
      },
    };

    next();
  } catch {
    next(new HttpError(401, "Authentication required."));
  }
}
