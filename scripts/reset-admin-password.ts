/**
 * One-time, safe Admin password reset for when the bootstrap Admin (see
 * src/server/bootstrap-admin.ts) already exists in the database with a
 * stale/incorrect password hash — bootstrap only ever creates a user for
 * ADMIN_EMAIL, it never overwrites one that already exists, so changing
 * ADMIN_PASSWORD and redeploying alone does nothing for an existing row.
 *
 * This script finds that existing user by ADMIN_EMAIL, re-hashes
 * ADMIN_PASSWORD with bcrypt, and updates the row in place — it never
 * inserts a new user and never touches any other account.
 *
 * Run with: npm run reset-admin-password  (see README/PR description for
 * how to point this at the production database).
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const PASSWORD_HASH_COST = 10;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADMIN_ROLE_NAME = "HR Admin";

function fail(message: string): never {
  console.error(`[reset-admin-password] ${message}`);
  process.exit(1);
}

async function main() {
  if (!process.env.DATABASE_URL) {
    fail("DATABASE_URL is not set — point this at the target database before running.");
  }

  const rawEmail = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!rawEmail?.trim()) fail("ADMIN_EMAIL is not set.");
  if (!password) fail("ADMIN_PASSWORD is not set.");

  const email = rawEmail.trim().toLowerCase();
  if (!emailPattern.test(email)) fail("ADMIN_EMAIL is not a valid email address.");
  if (password.length < 8) fail("ADMIN_PASSWORD must be at least 8 characters.");

  console.log(`[reset-admin-password] Target email: ${email}`);

  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing) {
      fail(
        `No user found for "${email}" — this script only resets an existing user's password. ` +
          "If no Admin exists yet, log in once after deploy (bootstrap creates it automatically) " +
          "or check ADMIN_EMAIL for typos.",
      );
    }
    console.log(`[reset-admin-password] Found existing user id ${existing.id}.`);

    const role = await prisma.role.findUnique({ where: { name: ADMIN_ROLE_NAME } });
    if (!role) {
      fail(
        `Role "${ADMIN_ROLE_NAME}" does not exist in this database — staff roles are not seeded. ` +
          "Log in once after deploy, or run the normal bootstrap/seed flow, before retrying.",
      );
    }

    const passwordHash = await bcrypt.hash(password, PASSWORD_HASH_COST);

    await prisma.user.update({
      where: { id: existing.id },
      data: {
        passwordHash,
        roleId: role.id,
        isActive: true,
        deletedAt: null,
      },
    });

    console.log(
      `[reset-admin-password] Done. Updated password hash, role -> "${ADMIN_ROLE_NAME}", ` +
        "isActive -> true for the existing user. (Password/hash never logged.)",
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("[reset-admin-password] Unexpected failure:", error);
  process.exitCode = 1;
});
