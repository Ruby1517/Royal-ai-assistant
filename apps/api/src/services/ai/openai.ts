import OpenAI from "openai";
import { env } from "../../config/env";

export type GenerateTextInput = {
  prompt: string;
  systemPrompt?: string;
};

export async function generateText(input: GenerateTextInput) {
  if (!env.OPENAI_API_KEY) {
    throw new Error("OpenAI is not configured.");
  }

  const client = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
  });

  const response = await client.responses.create({
    model: env.OPENAI_MODEL,
    input: [
      ...(input.systemPrompt ? [{ role: "system" as const, content: input.systemPrompt }] : []),
      { role: "user" as const, content: input.prompt },
    ],
  });

  return response.output_text;
}
