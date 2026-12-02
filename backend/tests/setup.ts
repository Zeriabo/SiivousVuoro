import "dotenv/config";
import { afterAll, beforeEach } from "vitest";
import { seedDatabase } from "../prisma/seed.js";
import { prisma } from "../src/lib/prisma.js";

beforeEach(async () => {
  await seedDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});
