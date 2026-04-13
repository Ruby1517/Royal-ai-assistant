import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../errors/http-error";
import { requireRoles } from "./authorize";

describe("requireRoles", () => {
  it("allows an authorized role", () => {
    const middleware = requireRoles("owner", "manager");
    const next = vi.fn();

    middleware(
      {
        auth: {
          token: "token",
          user: {
            id: "user-1",
            email: "owner@example.com",
            fullName: "Owner Example",
            role: "owner",
            isActive: true,
          },
        },
      } as Request,
      {} as Response,
      next
    );

    expect(next).toHaveBeenCalledWith();
  });

  it("blocks an unauthorized role", () => {
    const middleware = requireRoles("owner", "manager");
    const next = vi.fn();

    middleware(
      {
        auth: {
          token: "token",
          user: {
            id: "user-2",
            email: "tech@example.com",
            fullName: "Tech Example",
            role: "technician",
            isActive: true,
          },
        },
      } as Request,
      {} as Response,
      next
    );

    expect(next).toHaveBeenCalledWith(expect.any(HttpError));
    expect((next.mock.calls[0][0] as HttpError).statusCode).toBe(403);
  });
});
