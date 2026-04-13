import { PrismaClient } from "@prisma/client";

declare global {
  var prismaApi: PrismaClient | undefined;
}

export const prisma =
  global.prismaApi ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.prismaApi = prisma;
}
