import type { Request } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import {
  authenticateUser,
  getAuthTokenFromRequest,
  hashPassword,
  sanitizeUser,
  signAuthToken,
  verifyAuthToken,
} from "./auth.service";

describe("auth service", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "super-secret-test-key-123";
    process.env.JWT_EXPIRES_IN = "12h";
    process.env.AUTH_COOKIE_NAME = "royal_auth_token";
    process.env.AUTH_COOKIE_SECURE = "false";
    process.env.AUTH_COOKIE_SAME_SITE = "lax";
  });

  it("authenticates a valid user and returns a safe user payload", async () => {
    const passwordHash = await hashPassword("TempPassword123!");
    const prismaMock = {
      user: {
        findUnique: async () => ({
          id: "user-1",
          fullName: "Owner Example",
          email: "owner@example.com",
          phone: null,
          passwordHash,
          role: "owner",
          isActive: true,
          createdAt: new Date("2024-01-01T00:00:00.000Z"),
          updatedAt: new Date("2024-01-01T00:00:00.000Z"),
        }),
      },
    };

    const user = await authenticateUser(
      { email: "owner@example.com", password: "TempPassword123!" },
      prismaMock as never
    );
    const safeUser = sanitizeUser(user);

    expect(safeUser.email).toBe("owner@example.com");
    expect("passwordHash" in safeUser).toBe(false);
  });

  it("creates and verifies an auth token", () => {
    const token = signAuthToken({
      sub: "user-1",
      email: "owner@example.com",
      role: "owner",
    });

    const payload = verifyAuthToken(token);

    expect(payload.sub).toBe("user-1");
    expect(payload.role).toBe("owner");
  });

  it("reads the auth token from cookies", () => {
    const token = getAuthTokenFromRequest({
      cookies: {
        royal_auth_token: "cookie-token",
      },
      headers: {},
    } as unknown as Request);

    expect(token).toBe("cookie-token");
  });
});
