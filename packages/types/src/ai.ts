export type AiTaskType =
  | "intake_summary"
  | "estimate_draft"
  | "daily_summary"
  | "message_suggestion";

export type AiJobInput = {
  type: AiTaskType;
  prompt: string;
  systemPrompt?: string;
  context?: Record<string, unknown>;
};

export type AiJobResult = {
  id: string;
  type: AiTaskType;
  output: string;
  model: string;
  createdAt: string;
};
