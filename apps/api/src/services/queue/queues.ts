import { Queue } from "bullmq";
import { createRedisConnection } from "./redis";

export const QUEUES = {
  notifications: "notifications",
  ai: "ai",
  operations: "operations",
} as const;

const notificationsConnection = createRedisConnection();
const aiConnection = createRedisConnection();
const operationsConnection = createRedisConnection();

export const notificationQueue = new Queue(QUEUES.notifications, {
  connection: notificationsConnection,
});

export const aiQueue = new Queue(QUEUES.ai, {
  connection: aiConnection,
});

export const operationsQueue = new Queue(QUEUES.operations, {
  connection: operationsConnection,
});

export async function closeQueues() {
  await Promise.all([
    notificationQueue.close(),
    aiQueue.close(),
    operationsQueue.close(),
    notificationsConnection.quit(),
    aiConnection.quit(),
    operationsConnection.quit(),
  ]);
}
