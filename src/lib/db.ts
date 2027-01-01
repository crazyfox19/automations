import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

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

export type Tx = Prisma.TransactionClient;

/** Holds the person's row until the transaction ends, so requests sent at the same time are counted one by one. */
export async function lockUser(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}
