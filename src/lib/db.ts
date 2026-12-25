import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/**
 * The database client, made on first use rather than on import, so `next build`
 * does not need DATABASE_URL. One client is kept, also across hot reloads in development.
 */
export function db() {
  return (globalForPrisma.prisma ??= createClient());
}
