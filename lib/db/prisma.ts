/**
 * Prisma Client Singleton with pg driver adapter (Prisma v7+)
 *
 * Prisma v7 requires a driver adapter instead of the binary query engine.
 * We use @prisma/adapter-pg backed by the `pg` package.
 *
 * In development, Next.js hot-reloading creates multiple module instances.
 * This singleton pattern prevents "too many clients" warnings by reusing
 * the same PrismaClient across hot reloads.
 */

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL!;
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter } as any);
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
