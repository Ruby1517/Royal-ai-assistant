import type { PrismaClient, User } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { Request } from "express";
import jwt, { type SignOptions } from "jsonwebtoken";
import { HttpError } from "../../common/errors/http-error";
import { env } from "../../config/env";

export type SafeUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: User["role"];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type AuthTokenPayload = {
  sub: string;
  email: string;
  role: User["role"];
};

export function sanitizeUser(user: User): SafeUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export async function hashPassword(password: string) {
  // bcryptjs avoids native build friction across Railway/Vercel style deployments.
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export function signAuthToken(payload: AuthTokenPayload) {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

export function verifyAuthToken(token: string) {
  return jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
}

export function getAuthTokenFromRequest(request: Request) {
  const authorization = request.headers.authorization;

  if (authorization?.startsWith("Bearer ")) {
    return authorization.slice("Bearer ".length);
  }

  return request.cookies?.[env.AUTH_COOKIE_NAME] as string | undefined;
}

export function getAuthCookieOptions() {
  const secure = env.AUTH_COOKIE_SECURE || env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure,
    sameSite: secure ? env.AUTH_COOKIE_SAME_SITE : "lax",
    path: "/",
    maxAge: 12 * 60 * 60 * 1000,
  } as const;
}

export function clearAuthCookie(_request: Request, response: import("express").Response) {
  response.clearCookie(env.AUTH_COOKIE_NAME, {
    ...getAuthCookieOptions(),
    expires: new Date(0),
  });
}

export async function authenticateUser(
  input: { email: string; password: string },
  prisma: Pick<PrismaClient, "user">
) {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });

  if (!user || !user.isActive) {
    throw new HttpError(401, "Invalid email or password.");
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);

  if (!passwordMatches) {
    throw new HttpError(401, "Invalid email or password.");
  }

  return user satisfies User;
}
