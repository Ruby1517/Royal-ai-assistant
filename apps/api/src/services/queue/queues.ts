import { Queue } from "bullmq";
import { createRedisConnection } from "./redis";

export const QUEUES = {
  notifications: "notifications",
  ai: "ai",
} as const;

const notificationsConnection = createRedisConnection();
const aiConnection = createRedisConnection();

export const notificationQueue = new Queue(QUEUES.notifications, {
  connection: notificationsConnection,
});

export const aiQueue = new Queue(QUEUES.ai, {
  connection: aiConnection,
});

export async function closeQueues() {
  await Promise.all([
    notificationQueue.close(),
    aiQueue.close(),
    notificationsConnection.quit(),
    aiConnection.quit(),
  ]);
}
