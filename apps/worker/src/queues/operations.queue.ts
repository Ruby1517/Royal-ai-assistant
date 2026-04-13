import { Queue } from "bullmq";
import { createRedisConnection } from "../redis";

export const OPERATIONS_QUEUE_NAME = "operations";

const operationsConnection = createRedisConnection();

export const operationsQueue = new Queue(OPERATIONS_QUEUE_NAME, {
  connection: operationsConnection,
});

export async function closeOperationsQueue() {
  await Promise.all([operationsQueue.close(), operationsConnection.quit()]);
}
