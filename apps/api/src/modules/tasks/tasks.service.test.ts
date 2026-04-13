import { describe, expect, it } from "vitest";
import { HttpError } from "../../common/errors/http-error";
import { assertTaskStatusAccess, buildTaskListWhere, resolveCompletedAt } from "./tasks.service";

describe("tasks.service", () => {
  it("limits technician list queries to assigned tasks", () => {
    expect(
      buildTaskListWhere({
        actor: {
          id: "tech-1",
          role: "technician",
        },
      })
    ).toEqual({
      assignedToUserId: "tech-1",
    });
  });

  it("builds overdue filters against non-done tasks", () => {
    const now = new Date("2026-04-13T12:00:00.000Z");
    const where = buildTaskListWhere({
      actor: {
        id: "manager-1",
        role: "manager",
      },
      overdueOnly: true,
      now,
    });

    expect(where.status).toEqual({ not: "done" });
    expect(where.dueDate).toEqual({ lt: now });
  });

  it("sets completedAt when task moves to done", () => {
    const result = resolveCompletedAt("done", null);
    expect(result).toBeInstanceOf(Date);
  });

  it("clears completedAt when task leaves done", () => {
    const result = resolveCompletedAt("todo", new Date("2026-04-12T12:00:00.000Z"));
    expect(result).toBeNull();
  });

  it("blocks technicians from updating tasks not assigned to them", () => {
    expect(() =>
      assertTaskStatusAccess(
        {
          id: "tech-1",
          role: "technician",
        },
        {
          assignedToUserId: "tech-2",
        }
      )
    ).toThrowError(HttpError);
  });
});
