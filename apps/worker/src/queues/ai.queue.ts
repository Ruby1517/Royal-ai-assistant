import { Queue } from "bullmq";
import { createRedisConnection } from "../redis";

export const AI_QUEUE_NAME = "ai";

const aiConnection = createRedisConnection();

export const aiQueue = new Queue(AI_QUEUE_NAME, {
  connection: aiConnection,
});

export async function closeAiQueue() {
  await Promise.all([aiQueue.close(), aiConnection.quit()]);
}
