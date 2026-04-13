import { prisma } from "../prisma";
import { type AiPayload, generateText } from "../services/ai/generate-text";

export async function runAiEstimateDraftJob(jobId: string, payload: AiPayload) {
  await prisma.jobRecord.update({
    where: { id: jobId },
    data: { status: "processing" },
  });

  const output = await generateText(payload);

  await prisma.jobRecord.update({
    where: { id: jobId },
    data: {
      status: "completed",
      processedAt: new Date(),
      result: {
        type: "ai-estimate-draft",
        output,
      },
    },
  });
}
