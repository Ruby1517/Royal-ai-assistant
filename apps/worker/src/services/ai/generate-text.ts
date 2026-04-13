import OpenAI from "openai";
import { env } from "../../env";

export type AiPayload = {
  prompt: string;
  systemPrompt?: string;
};

export async function generateText(payload: AiPayload) {
  if (!env.OPENAI_API_KEY) {
    throw new Error("OpenAI is not configured.");
  }

  const client = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
  });

  const response = await client.responses.create({
    model: env.OPENAI_MODEL,
    input: [
      ...(payload.systemPrompt ? [{ role: "system" as const, content: payload.systemPrompt }] : []),
      { role: "user" as const, content: payload.prompt },
    ],
  });

  return response.output_text;
}
