"use client";

import { useAuth } from "@/components/shared/auth-provider";
import {
  type TaskPriority,
  type TaskRecord,
  type TaskStatus,
  createJobTask,
  getTaskOptions,
  listJobTasks,
  updateTask,
  updateTaskStatus,
} from "@/lib/api/tasks";
import { canManageTasks, canUpdateTaskStatus } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useMemo, useState } from "react";

type JobTasksSectionProps = {
  jobId: string;
};

type TaskFormState = {
  title: string;
  description: string;
  assignedToUserId: string;
  priority: TaskPriority;
  dueDate: string;
};

const emptyFormState: TaskFormState = {
  title: "",
  description: "",
  assignedToUserId: "",
  priority: "normal",
  dueDate: "",
};

const statusOptions: TaskStatus[] = ["todo", "in_progress", "blocked", "done"];
const priorityOptions: TaskPriority[] = ["low", "normal", "high", "urgent"];

export function JobTasksSection({ jobId }: JobTasksSectionProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canWrite = canManageTasks(user?.role);
  const canUpdateStatus = canUpdateTaskStatus(user?.role);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [formValues, setFormValues] = useState<TaskFormState>(emptyFormState);
  const titleId = useId();
  const descriptionId = useId();
  const assignedToId = useId();
  const priorityId = useId();
  const dueDateId = useId();

  const tasksQuery = useQuery({
    queryKey: ["job-tasks", jobId],
    queryFn: () => listJobTasks(jobId),
  });

  const taskOptionsQuery = useQuery({
    queryKey: ["task-options"],
    queryFn: getTaskOptions,
    enabled: canWrite,
  });

  const createTaskMutation = useMutation({
    mutationFn: () =>
      createJobTask(jobId, {
        title: formValues.title.trim(),
        description: formValues.description.trim() || null,
        assignedToUserId: formValues.assignedToUserId || null,
        priority: formValues.priority,
        dueDate: formValues.dueDate || null,
      }),
    onSuccess: async () => {
      setFormValues(emptyFormState);
      await queryClient.invalidateQueries({ queryKey: ["job-tasks", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["my-tasks"] });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async () => {
      if (!editingTask) {
        throw new Error("Task edit state is unavailable.");
      }

      return updateTask(editingTask.id, {
        title: formValues.title.trim(),
        description: formValues.description.trim() || null,
        assignedToUserId: formValues.assignedToUserId || null,
        priority: formValues.priority,
        dueDate: formValues.dueDate || null,
      });
    },
    onSuccess: async () => {
      setEditingTask(null);
      setFormValues(emptyFormState);
      await queryClient.invalidateQueries({ queryKey: ["job-tasks", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["my-tasks"] });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      updateTaskStatus(taskId, status),
    onSuccess: async (_result, variables) => {
      if (editingTask?.id === variables.taskId) {
        setEditingTask(null);
        setFormValues(emptyFormState);
      }

      await queryClient.invalidateQueries({ queryKey: ["job-tasks", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["my-tasks"] });
    },
  });

  const mutationError = useMemo(() => {
    for (const mutation of [createTaskMutation, updateTaskMutation, updateStatusMutation]) {
      if (mutation.isError) {
        return mutation.error instanceof Error ? mutation.error.message : "Task action failed.";
      }
    }

    return null;
  }, [createTaskMutation, updateStatusMutation, updateTaskMutation]);

  function startEditing(task: TaskRecord) {
    setEditingTask(task);
    setFormValues({
      title: task.title,
      description: task.description ?? "",
      assignedToUserId: task.assignedToUserId ?? "",
      priority: task.priority,
      dueDate: task.dueDate ? toDateInput(task.dueDate) : "",
    });
  }

  function resetForm() {
    setEditingTask(null);
    setFormValues(emptyFormState);
  }

  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-semibold text-slate-950">Tasks</h3>
          <p className="mt-2 text-sm text-slate-600">
            Track assigned work, due dates, and completion state for this job.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {tasksQuery.isLoading ? (
          <p className="text-sm text-slate-600">Loading tasks...</p>
        ) : tasksQuery.isError ? (
          <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {tasksQuery.error instanceof Error ? tasksQuery.error.message : "Tasks unavailable."}
          </p>
        ) : tasksQuery.data?.tasks.length ? (
          tasksQuery.data.tasks.map((task) => (
            <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4" key={task.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-950">{task.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {task.assignedToUser?.fullName || "Unassigned"} · {task.priority}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Due {task.dueDate ? formatDateTime(task.dueDate) : "No due date"}
                  </p>
                  {task.description ? (
                    <p className="mt-2 text-sm text-slate-600">{task.description}</p>
                  ) : null}
                </div>

                <div className="flex flex-col items-end gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
                      task.status === "done"
                        ? "bg-emerald-100 text-emerald-700"
                        : task.dueDate && new Date(task.dueDate) < new Date()
                          ? "bg-amber-100 text-amber-800"
                          : "bg-white text-slate-700"
                    }`}
                  >
                    {task.status.replaceAll("_", " ")}
                  </span>
                  {canWrite ? (
                    <button
                      className="text-sm font-medium text-royal-700"
                      onClick={() => startEditing(task)}
                      type="button"
                    >
                      Edit
                    </button>
                  ) : null}
                </div>
              </div>

              {canUpdateStatus ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {statusOptions.map((status) => (
                    <button
                      className={`rounded-full px-3 py-2 text-xs font-medium uppercase tracking-[0.14em] ${
                        task.status === status
                          ? "bg-slate-950 text-white"
                          : "bg-white text-slate-700"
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
          ))
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
            No tasks have been added to this job yet.
          </p>
        )}
      </div>

      {canWrite ? (
        <form
          className="mt-6 space-y-4 rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (editingTask) {
              void updateTaskMutation.mutateAsync();
              return;
            }

            void createTaskMutation.mutateAsync();
          }}
        >
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={titleId}>
              Title
            </label>
            <input
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
              id={titleId}
              onChange={(event) =>
                setFormValues((current) => ({ ...current, title: event.target.value }))
              }
              value={formValues.title}
            />
          </div>

          <div>
            <label
              className="mb-2 block text-sm font-medium text-slate-700"
              htmlFor={descriptionId}
            >
              Description
            </label>
            <textarea
              className="min-h-24 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
              id={descriptionId}
              onChange={(event) =>
                setFormValues((current) => ({ ...current, description: event.target.value }))
              }
              value={formValues.description}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label
                className="mb-2 block text-sm font-medium text-slate-700"
                htmlFor={assignedToId}
              >
                Assignee
              </label>
              <select
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                id={assignedToId}
                onChange={(event) =>
                  setFormValues((current) => ({ ...current, assignedToUserId: event.target.value }))
                }
                value={formValues.assignedToUserId}
              >
                <option value="">Unassigned</option>
                {taskOptionsQuery.data?.users.map((taskUser) => (
                  <option key={taskUser.id} value={taskUser.id}>
                    {taskUser.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={priorityId}>
                Priority
              </label>
              <select
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                id={priorityId}
                onChange={(event) =>
                  setFormValues((current) => ({
                    ...current,
                    priority: event.target.value as TaskPriority,
                  }))
                }
                value={formValues.priority}
              >
                {priorityOptions.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor={dueDateId}>
                Due date
              </label>
              <input
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                id={dueDateId}
                onChange={(event) =>
                  setFormValues((current) => ({ ...current, dueDate: event.target.value }))
                }
                type="datetime-local"
                value={formValues.dueDate}
              />
            </div>
          </div>

          {mutationError ? (
            <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {mutationError}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <button
              className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
              disabled={
                (!editingTask && createTaskMutation.isPending) ||
                (editingTask !== null && updateTaskMutation.isPending) ||
                !formValues.title.trim()
              }
              type="submit"
            >
              {editingTask
                ? updateTaskMutation.isPending
                  ? "Saving..."
                  : "Save changes"
                : createTaskMutation.isPending
                  ? "Creating..."
                  : "Create task"}
            </button>
            {editingTask ? (
              <button
                className="rounded-full border border-slate-200 px-5 py-3 text-sm font-medium text-slate-700"
                onClick={resetForm}
                type="button"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}

function toDateInput(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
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
