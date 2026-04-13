import IORedis from "ioredis";
import { env } from "./env";

export function createRedisConnection() {
  return new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
  });
}
