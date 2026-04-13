import { PrismaClient, Role } from "@prisma/client";
import { env } from "../src/config/env";
import { hashPassword } from "../src/modules/auth/auth.service";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await hashPassword(env.SEED_OWNER_PASSWORD);

  await prisma.user.upsert({
    where: { email: env.SEED_OWNER_EMAIL.toLowerCase() },
    update: {
      fullName: env.SEED_OWNER_FULL_NAME,
      phone: env.SEED_OWNER_PHONE || null,
      passwordHash,
      role: Role.owner,
      isActive: true,
    },
    create: {
      fullName: env.SEED_OWNER_FULL_NAME,
      email: env.SEED_OWNER_EMAIL.toLowerCase(),
      phone: env.SEED_OWNER_PHONE || null,
      passwordHash,
      role: Role.owner,
      isActive: true,
    },
  });

  console.log(`Seeded owner user: ${env.SEED_OWNER_EMAIL}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
