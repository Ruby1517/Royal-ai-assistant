import type { PrismaClient } from "@prisma/client";
import { Router } from "express";
import { asyncHandler } from "../../common/middleware/async-handler";
import { requireAuth } from "../../common/middleware/auth.middleware";
import { loginRateLimiter } from "../../common/middleware/login-rate-limit";
import { env } from "../../config/env";
import { prisma } from "../../db/prisma";
import { loginSchema } from "./auth.schemas";
import {
  authenticateUser,
  clearAuthCookie,
  getAuthCookieOptions,
  sanitizeUser,
  signAuthToken,
} from "./auth.service";

type AuthRouterDependencies = {
  prismaClient?: Pick<PrismaClient, "user">;
};

export function createAuthRouter(dependencies: AuthRouterDependencies = {}) {
  const prismaClient = dependencies.prismaClient ?? prisma;
  const authRouter = Router();

  authRouter.post(
    "/login",
    loginRateLimiter,
    asyncHandler(async (request, response) => {
      const input = loginSchema.parse(request.body);
      const user = await authenticateUser(input, prismaClient);
      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      response.cookie(env.AUTH_COOKIE_NAME, token, getAuthCookieOptions());

      response.json({
        user: sanitizeUser(user),
      });
    })
  );

  authRouter.get(
    "/me",
    requireAuth,
    asyncHandler(async (request, response) => {
      const authUser = request.auth?.user;

      if (!authUser) {
        response.status(401).json({
          message: "Authentication required.",
        });
        return;
      }

      const user = await prismaClient.user.findUniqueOrThrow({
        where: { id: authUser.id },
      });

      response.json({
        user: sanitizeUser(user),
      });
    })
  );

  authRouter.post("/logout", (_request, response) => {
    clearAuthCookie(_request, response);
    response.status(204).send();
  });

  return authRouter;
}
