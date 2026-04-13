import { Queue } from "bullmq";
import { createRedisConnection } from "../redis";

export const MESSAGE_QUEUE_NAME = "notifications";

const messageConnection = createRedisConnection();

export const messageQueue = new Queue(MESSAGE_QUEUE_NAME, {
  connection: messageConnection,
});

export async function closeMessageQueue() {
  await Promise.all([messageQueue.close(), messageConnection.quit()]);
}
