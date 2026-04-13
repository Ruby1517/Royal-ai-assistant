import { PrismaClient, Role } from "@prisma/client";
import { env } from "../src/config/env";
import { hashPassword } from "../src/modules/auth/auth.service";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  const ownerPasswordHash = await hashPassword(env.SEED_OWNER_PASSWORD);
  const samplePasswordHash = await hashPassword("Password123$");

  const owner = await prisma.user.upsert({
    where: { email: env.SEED_OWNER_EMAIL.toLowerCase() },
    update: {
      fullName: env.SEED_OWNER_FULL_NAME,
      phone: env.SEED_OWNER_PHONE || null,
      passwordHash: ownerPasswordHash,
      role: Role.owner,
      isActive: true,
    },
    create: {
      fullName: env.SEED_OWNER_FULL_NAME,
      email: env.SEED_OWNER_EMAIL.toLowerCase(),
      phone: env.SEED_OWNER_PHONE || null,
      passwordHash: ownerPasswordHash,
      role: Role.owner,
      isActive: true,
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: "manager@example.com" },
    update: {
      fullName: "Shop Manager",
      phone: "5595551001",
      passwordHash: samplePasswordHash,
      role: Role.manager,
      isActive: true,
    },
    create: {
      fullName: "Shop Manager",
      email: "manager@example.com",
      phone: "5595551001",
      passwordHash: samplePasswordHash,
      role: Role.manager,
      isActive: true,
    },
  });

  const estimator = await prisma.user.upsert({
    where: { email: "estimator@example.com" },
    update: {
      fullName: "Estimator John",
      phone: "5595551002",
      passwordHash: samplePasswordHash,
      role: Role.estimator,
      isActive: true,
    },
    create: {
      fullName: "Estimator John",
      email: "estimator@example.com",
      phone: "5595551002",
      passwordHash: samplePasswordHash,
      role: Role.estimator,
      isActive: true,
    },
  });

  const technician = await prisma.user.upsert({
    where: { email: "tech@example.com" },
    update: {
      fullName: "Technician Mike",
      phone: "5595551003",
      passwordHash: samplePasswordHash,
      role: Role.technician,
      isActive: true,
    },
    create: {
      fullName: "Technician Mike",
      email: "tech@example.com",
      phone: "5595551003",
      passwordHash: samplePasswordHash,
      role: Role.technician,
      isActive: true,
    },
  });

  const customer =
    (await prisma.customer.findFirst({
      where: { phone: "5591234567" },
    })) ??
    (await prisma.customer.create({
      data: {
        firstName: "Ali",
        lastName: "Rezaei",
        phone: "5591234567",
        email: "ali@example.com",
      },
    }));

  const vehicle =
    (await prisma.vehicle.findFirst({
      where: {
        customerId: customer.id,
        plateNumber: "ABC1234",
      },
    })) ??
    (await prisma.vehicle.create({
      data: {
        customerId: customer.id,
        make: "Toyota",
        model: "Camry",
        year: 2020,
        color: "White",
        plateNumber: "ABC1234",
      },
    }));

  const job =
    (await prisma.job.findUnique({
      where: { jobNumber: "RAC-2026-0001" },
    })) ??
    (await prisma.job.create({
      data: {
        jobNumber: "RAC-2026-0001",
        customerId: customer.id,
        vehicleId: vehicle.id,
        status: "in_repair",
        priority: "high",
        source: "website",
        intakeNotes: "Front bumper damaged after accident",
        assignedEstimatorId: estimator.id,
        assignedTechnicianId: technician.id,
        createdById: manager.id,
        etaDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      },
    }));

  const delayedJob =
    (await prisma.job.findUnique({
      where: { jobNumber: "RAC-2026-0002" },
    })) ??
    (await prisma.job.create({
      data: {
        jobNumber: "RAC-2026-0002",
        customerId: customer.id,
        vehicleId: vehicle.id,
        status: "waiting_parts",
        priority: "normal",
        source: "phone",
        intakeNotes: "Rear damage waiting for parts",
        assignedEstimatorId: estimator.id,
        createdById: manager.id,
        etaDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    }));

  await prisma.mediaFile.upsert({
    where: {
      id:
        (
          await prisma.mediaFile.findFirst({
            where: {
              jobId: job.id,
              fileKey: "jobs/sample-job-1/damage1.jpg",
            },
            select: { id: true },
          })
        )?.id ?? "00000000-0000-0000-0000-000000000001",
    },
    update: {
      uploadedById: technician.id,
      fileUrl: "https://example.com/damage1.jpg",
      fileType: "image/jpeg",
      category: "damage_photo",
      caption: "Front bumper damage",
    },
    create: {
      jobId: job.id,
      uploadedById: technician.id,
      fileUrl: "https://example.com/damage1.jpg",
      fileKey: "jobs/sample-job-1/damage1.jpg",
      fileType: "image/jpeg",
      category: "damage_photo",
      caption: "Front bumper damage",
    },
  });

  await prisma.damageReport.upsert({
    where: { jobId: job.id },
    update: {
      severity: "moderate",
      affectedAreas: {
        areas: ["front_bumper", "hood"],
        otherText: null,
      },
      humanSummary: "Front bumper cracked and hood dented",
      aiSummary: "Moderate front collision damage",
      estimatorNotes: "Needs replacement",
      approvedById: estimator.id,
      approvedAt: new Date(),
    },
    create: {
      jobId: job.id,
      severity: "moderate",
      affectedAreas: {
        areas: ["front_bumper", "hood"],
        otherText: null,
      },
      humanSummary: "Front bumper cracked and hood dented",
      aiSummary: "Moderate front collision damage",
      estimatorNotes: "Needs replacement",
      approvedById: estimator.id,
      approvedAt: new Date(),
    },
  });

  await prisma.estimate.upsert({
    where: { estimateNumber: "EST-0001" },
    update: {
      jobId: job.id,
      status: "approved",
      laborAmount: 500,
      partsAmount: 1200,
      paintAmount: 300,
      otherAmount: 100,
      totalAmount: 2100,
      summary: "Front bumper replacement and repaint",
      version: 1,
      createdById: estimator.id,
      approvedById: manager.id,
      approvedAt: new Date(),
    },
    create: {
      jobId: job.id,
      estimateNumber: "EST-0001",
      status: "approved",
      laborAmount: 500,
      partsAmount: 1200,
      paintAmount: 300,
      otherAmount: 100,
      totalAmount: 2100,
      summary: "Front bumper replacement and repaint",
      version: 1,
      createdById: estimator.id,
      approvedById: manager.id,
      approvedAt: new Date(),
    },
  });

  const existingTasks = await prisma.task.findMany({
    where: {
      jobId: { in: [job.id, delayedJob.id] },
      title: {
        in: ["Order parts", "Repair bumper", "Follow up parts delay"],
      },
    },
    select: {
      id: true,
      title: true,
    },
  });

  const existingTaskTitles = new Set(existingTasks.map((task) => task.title));

  if (!existingTaskTitles.has("Order parts")) {
    await prisma.task.create({
      data: {
        jobId: job.id,
        title: "Order parts",
        status: "done",
        priority: "normal",
        assignedToUserId: estimator.id,
        dueDate: new Date(),
        completedAt: new Date(),
        createdById: manager.id,
      },
    });
  }

  if (!existingTaskTitles.has("Repair bumper")) {
    await prisma.task.create({
      data: {
        jobId: job.id,
        title: "Repair bumper",
        status: "in_progress",
        priority: "high",
        assignedToUserId: technician.id,
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdById: manager.id,
      },
    });
  }

  if (!existingTaskTitles.has("Follow up parts delay")) {
    await prisma.task.create({
      data: {
        jobId: delayedJob.id,
        title: "Follow up parts delay",
        status: "todo",
        priority: "urgent",
        assignedToUserId: manager.id,
        dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        createdById: manager.id,
      },
    });
  }

  const existingMessage = await prisma.message.findFirst({
    where: {
      jobId: job.id,
      channel: "sms",
      direction: "outbound",
      body: "Your car is currently in repair.",
    },
    select: { id: true },
  });

  if (!existingMessage) {
    await prisma.message.create({
      data: {
        jobId: job.id,
        customerId: customer.id,
        channel: "sms",
        direction: "outbound",
        body: "Your car is currently in repair.",
        status: "sent",
        sentByUserId: manager.id,
        sentAt: new Date(),
      },
    });
  }

  const existingAiRun = await prisma.aiRun.findFirst({
    where: {
      jobId: job.id,
      agentName: "intake_summary",
    },
    select: { id: true },
  });

  if (!existingAiRun) {
    await prisma.aiRun.create({
      data: {
        jobId: job.id,
        agentName: "intake_summary",
        inputPayload: { notes: "Front damage" },
        outputPayload: {
          summary: "Moderate front damage",
          severity: "moderate",
        },
        status: "success",
      },
    });
  }

  const existingActivityLog = await prisma.activityLog.findFirst({
    where: {
      jobId: job.id,
      action: "JOB_CREATED",
      entityType: "job",
      entityId: job.id,
    },
    select: { id: true },
  });

  if (!existingActivityLog) {
    await prisma.activityLog.create({
      data: {
        jobId: job.id,
        userId: manager.id,
        action: "JOB_CREATED",
        entityType: "job",
        entityId: job.id,
      },
    });
  }

  console.log("Seeded users:", {
    owner: owner.email,
    manager: manager.email,
    estimator: estimator.email,
    technician: technician.email,
  });
  console.log("Seeded sample customer/job data.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
