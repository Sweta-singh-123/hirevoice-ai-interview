import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { isDatabaseConfigured } from "./env";

export { isDatabaseConfigured } from "./env";

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Database is not configured. Set DATABASE_URL in your .env file (see .env.example) to enable database-backed features. The app continues to run in mock-only mode until then.",
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

function createPrismaClient(): PrismaClient {
  if (!isDatabaseConfigured()) {
    // Returning a Proxy instead of throwing here means importing this module
    // never crashes the app at load time — only an actual query attempt does,
    // with a clear, catchable error instead of a raw connection failure.
    return new Proxy(
      {},
      {
        get() {
          throw new DatabaseNotConfiguredError();
        },
      },
    ) as PrismaClient;
  }

  // Prisma 7's client generator requires an explicit driver adapter rather
  // than the older implicit query-engine binary.
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
