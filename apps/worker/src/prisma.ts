import { PrismaClient } from "@prisma/client";

declare global {
  var prismaWorker: PrismaClient | undefined;
}

export const prisma =
  global.prismaWorker ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.prismaWorker = prisma;
}
