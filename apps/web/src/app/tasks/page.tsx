"use client";

import { ProtectedPage } from "@/components/layout/protected-page";
import { useAuth } from "@/components/shared/auth-provider";
import { type TaskStatus, listAssignedTasks, updateTaskStatus } from "@/lib/api/tasks";
import { canUpdateTaskStatus } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const statusOptions: TaskStatus[] = ["todo", "in_progress", "blocked", "done"];

export default function TasksPage() {
  return (
    <ProtectedPage
      title="My Tasks"
      description="Track tasks assigned to you and move overdue work forward."
    >
      <MyTasksShell />
    </ProtectedPage>
  );
}

function MyTasksShell() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canUpdate = canUpdateTaskStatus(user?.role);
  const tasksQuery = useQuery({
    queryKey: ["my-tasks"],
    queryFn: () => listAssignedTasks(),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      updateTaskStatus(taskId, status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["my-tasks"] });
    },
  });

  if (tasksQuery.isLoading) {
    return <StateCard title="Loading tasks" copy="Fetching tasks assigned to you." />;
  }

  if (tasksQuery.isError || !tasksQuery.data) {
    return (
      <StateCard
        title="Tasks unavailable"
        copy={
          tasksQuery.error instanceof Error
            ? tasksQuery.error.message
            : "Assigned tasks unavailable."
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {tasksQuery.data.tasks.length ? (
        tasksQuery.data.tasks.map((task) => {
          const isOverdue = task.dueDate
            ? new Date(task.dueDate) < new Date() && task.status !== "done"
            : false;

          return (
            <div
              className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-halo"
              key={task.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-950">{task.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {task.job.jobNumber} · {task.job.customer.fullName}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Due {task.dueDate ? formatDateTime(task.dueDate) : "No due date"} ·{" "}
                    {task.priority}
                  </p>
                  {task.description ? (
                    <p className="mt-2 text-sm text-slate-600">{task.description}</p>
                  ) : null}
                </div>
                <div className="text-right">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
                      isOverdue ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {task.status.replaceAll("_", " ")}
                  </span>
                </div>
              </div>

              {canUpdate ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {statusOptions.map((status) => (
                    <button
                      className={`rounded-full px-3 py-2 text-xs font-medium uppercase tracking-[0.14em] ${
                        task.status === status
                          ? "bg-slate-950 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                      disabled={task.status === status || updateStatusMutation.isPending}
                      key={status}
                      onClick={() => {
                        void updateStatusMutation.mutateAsync({ taskId: task.id, status });
                      }}
                      type="button"
                    >
                      {status.replaceAll("_", " ")}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })
      ) : (
        <StateCard title="No assigned tasks" copy="Nothing is assigned to you right now." />
      )}
    </div>
  );
}

function StateCard({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-3 text-sm text-slate-600">{copy}</p>
    </div>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}
