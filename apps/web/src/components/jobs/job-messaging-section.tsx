"use client";

import { useAuth } from "@/components/shared/auth-provider";
import {
  type JobMessage,
  listJobMessages,
  retryMessage,
  sendJobEmail,
  sendJobSms,
} from "@/lib/api/messages";
import { canSendMessages } from "@/lib/auth/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useMemo, useState } from "react";

type JobMessagingSectionProps = {
  jobId: string;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
};

type ChannelTab = "sms" | "email";

const smsPresets = {
  appointment_confirmation:
    "Your appointment is confirmed. Please reply if you need to reschedule.",
  parts_delay: "There is a parts delay on your repair. We will send an updated ETA shortly.",
  delayed_job_attention:
    "Your repair timeline needs an update. We are reviewing the next available ETA and will confirm it shortly.",
  ready_for_pickup: "Your vehicle is ready for pickup. Please contact us to confirm timing.",
  follow_up: "We wanted to follow up on your vehicle and make sure you have the latest update.",
} as const;

const emailPresets = {
  appointment_confirmation:
    "Your appointment has been confirmed. Please contact us if you need to reschedule.",
  parts_delay:
    "We are waiting on parts for your repair and will share a revised ETA as soon as possible.",
  delayed_job_attention:
    "Your repair timeline needs attention. We are reviewing the next available ETA and will send an update as soon as possible.",
  ready_for_pickup:
    "Your vehicle is ready for pickup. Please reply to confirm a convenient pickup time.",
  follow_up: "We wanted to share a quick update on your repair and next steps.",
} as const;

export function JobMessagingSection({
  jobId,
  customerName,
  customerPhone,
  customerEmail,
}: JobMessagingSectionProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canSend = canSendMessages(user?.role);
  const smsBodyId = useId();
  const emailSubjectId = useId();
  const emailBodyId = useId();
  const [tab, setTab] = useState<ChannelTab>("sms");
  const [smsBody, setSmsBody] = useState("");
  const [emailSubject, setEmailSubject] = useState("Repair update");
  const [emailBody, setEmailBody] = useState("");

  function resetMutationState() {
    sendSmsMutation.reset();
    sendEmailMutation.reset();
    retryMutation.reset();
  }

  const messagesQuery = useQuery({
    queryKey: ["job-messages", jobId],
    queryFn: () => listJobMessages(jobId),
  });

  const sendSmsMutation = useMutation({
    mutationFn: () => sendJobSms(jobId, { body: smsBody.trim() }),
    onSuccess: async () => {
      setSmsBody("");
      await queryClient.invalidateQueries({ queryKey: ["job-messages", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
    },
  });

  const sendEmailMutation = useMutation({
    mutationFn: () =>
      sendJobEmail(jobId, {
        subject: emailSubject.trim(),
        body: emailBody.trim(),
      }),
    onSuccess: async () => {
      setEmailSubject("Repair update");
      setEmailBody("");
      await queryClient.invalidateQueries({ queryKey: ["job-messages", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
    },
  });

  const retryMutation = useMutation({
    mutationFn: (messageId: string) => retryMessage(messageId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["job-messages", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["job-timeline", jobId] });
    },
  });

  const mutationError = useMemo(() => {
    for (const mutation of [sendSmsMutation, sendEmailMutation, retryMutation]) {
      if (mutation.isError) {
        return mutation.error instanceof Error
          ? mutation.error.message
          : "The message action could not be completed.";
      }
    }

    return null;
  }, [retryMutation, sendEmailMutation, sendSmsMutation]);

  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-semibold text-slate-950">Messages</h3>
          <p className="mt-2 text-sm text-slate-600">
            Queue SMS and email updates for {customerName}. Delivery is handled asynchronously.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <p>Phone: {customerPhone || "Not available"}</p>
          <p className="mt-1">Email: {customerEmail || "Not available"}</p>
        </div>
      </div>

      {canSend ? (
        <div className="mt-6 rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4">
          <div className="flex gap-2">
            {(["sms", "email"] as const).map((value) => (
              <button
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  tab === value
                    ? "bg-slate-950 text-white"
                    : "bg-white text-slate-700 hover:bg-slate-100"
                }`}
                key={value}
                onClick={() => {
                  resetMutationState();
                  setTab(value);
                }}
                type="button"
              >
                {value === "sms" ? "SMS" : "Email"}
              </button>
            ))}
          </div>

          {tab === "sms" ? (
            <div className="mt-4 space-y-4">
              <PresetRow
                presets={smsPresets}
                onSelect={(value) => setSmsBody(value)}
                title="SMS presets"
              />
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor={smsBodyId}
                >
                  Body
                </label>
                <textarea
                  id={smsBodyId}
                  className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                  onChange={(event) => {
                    resetMutationState();
                    setSmsBody(event.target.value);
                  }}
                  value={smsBody}
                />
              </div>
              <button
                className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                disabled={sendSmsMutation.isPending || !customerPhone || !smsBody.trim()}
                onClick={() => {
                  resetMutationState();
                  void sendSmsMutation.mutateAsync();
                }}
                type="button"
              >
                {sendSmsMutation.isPending ? "Queueing..." : "Queue SMS"}
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <PresetRow
                presets={emailPresets}
                onSelect={(value) => setEmailBody(value)}
                title="Email presets"
              />
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor={emailSubjectId}
                >
                  Subject
                </label>
                <input
                  id={emailSubjectId}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                  onChange={(event) => {
                    resetMutationState();
                    setEmailSubject(event.target.value);
                  }}
                  value={emailSubject}
                />
              </div>
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor={emailBodyId}
                >
                  Body
                </label>
                <textarea
                  id={emailBodyId}
                  className="min-h-32 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-royal-500"
                  onChange={(event) => {
                    resetMutationState();
                    setEmailBody(event.target.value);
                  }}
                  value={emailBody}
                />
              </div>
              <button
                className="rounded-full bg-slate-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                disabled={
                  sendEmailMutation.isPending ||
                  !customerEmail ||
                  !emailSubject.trim() ||
                  !emailBody.trim()
                }
                onClick={() => {
                  resetMutationState();
                  void sendEmailMutation.mutateAsync();
                }}
                type="button"
              >
                {sendEmailMutation.isPending ? "Queueing..." : "Queue email"}
              </button>
            </div>
          )}

          {mutationError ? (
            <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {mutationError}
            </p>
          ) : null}

          {sendSmsMutation.isSuccess || sendEmailMutation.isSuccess || retryMutation.isSuccess ? (
            <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              Message queued successfully.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Your role has read-only access to messaging.
        </p>
      )}

      <div className="mt-6 space-y-4">
        {messagesQuery.isLoading ? (
          <p className="text-sm text-slate-600">Loading message history...</p>
        ) : messagesQuery.isError ? (
          <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {messagesQuery.error instanceof Error
              ? messagesQuery.error.message
              : "Message history could not be loaded."}
          </p>
        ) : messagesQuery.data?.messages.length ? (
          messagesQuery.data.messages.map((message) => (
            <MessageCard
              canRetry={canSend && message.direction === "outbound" && message.status === "failed"}
              isRetrying={retryMutation.isPending && retryMutation.variables === message.id}
              key={message.id}
              message={message}
              onRetry={(messageId) => {
                resetMutationState();
                void retryMutation.mutateAsync(messageId);
              }}
            />
          ))
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
            No messages have been sent for this job yet.
          </p>
        )}
      </div>
    </div>
  );
}

function MessageCard({
  message,
  canRetry,
  isRetrying,
  onRetry,
}: {
  message: JobMessage;
  canRetry: boolean;
  isRetrying: boolean;
  onRetry: (messageId: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-950">
            {message.channel.toUpperCase()} · {message.status}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {formatDateTime(message.createdAt)}
            {message.sentByUser ? ` · ${message.sentByUser.fullName}` : ""}
          </p>
        </div>

        {canRetry ? (
          <button
            className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 disabled:opacity-60"
            disabled={isRetrying}
            onClick={() => onRetry(message.id)}
            type="button"
          >
            {isRetrying ? "Retrying..." : "Retry"}
          </button>
        ) : null}
      </div>

      {message.subject ? (
        <p className="mt-3 text-sm font-medium text-slate-800">{message.subject}</p>
      ) : null}

      <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{message.body}</p>
    </div>
  );
}

function PresetRow({
  presets,
  title,
  onSelect,
}: {
  presets: Record<string, string>;
  title: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {Object.entries(presets).map(([key, value]) => (
          <button
            className="rounded-full border border-slate-300 bg-white px-3 py-2 text-xs font-medium uppercase tracking-[0.12em] text-slate-700 transition hover:border-royal-300"
            key={key}
            onClick={() => onSelect(value)}
            type="button"
          >
            {key.replaceAll("_", " ")}
          </button>
        ))}
      </div>
    </div>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}
