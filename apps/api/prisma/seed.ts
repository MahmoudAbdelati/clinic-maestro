// Entry point for "pnpm --filter @clinic/api db:seed". Prisma 7 never runs it by itself.
import { loadRootEnv } from "../src/config/load-root-env.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { DEMO_CLINICS, DEMO_STAFF, seedDemo } from "./seed-demo.js";

loadRootEnv();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
try {
  await seedDemo(prisma, process.env.SEED_PASSWORD);
  console.log(`Seeded ${DEMO_CLINICS.length} demo clinics and ${DEMO_STAFF.length} demo staff.`);
} finally {
  await prisma.$disconnect();
}
