import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function testAuthorize(email: string, password: string) {
  console.log("Testing authorize conditions for: admin@example.com");
  console.log("");

  // Condition 1: Database configured
  if (!process.env.DATABASE_URL) {
    console.log("✗ FAIL: DATABASE_URL not configured");
    return;
  }
  console.log("✓ PASS: DATABASE_URL configured");

  // Condition 2: Email and password provided
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    console.log("✗ FAIL: Email or password empty");
    return;
  }
  console.log("✓ PASS: Email and password provided");

  // Condition 3: User lookup
  console.log("");
  console.log("Looking up user by email: admin@example.com");
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail, deletedAt: null },
    include: { role: { include: { permissions: true } } },
  });

  if (!user) {
    console.log("✗ FAIL: User not found");
    return;
  }
  console.log("✓ PASS: User found");
  console.log(`  - ID: ${user.id.substring(0, 8)}...`);
  console.log(`  - Email: ${user.email}`);
  console.log(`  - Name: ${user.name}`);

  // Condition 4: Active status
  console.log("");
  if (!user.isActive) {
    console.log("✗ FAIL: User is not active");
    return;
  }
  console.log("✓ PASS: User is active");

  // Condition 5: Password hash exists
  if (!user.passwordHash) {
    console.log("✗ FAIL: User has no password hash");
    return;
  }
  console.log("✓ PASS: User has password hash");

  // Condition 6: Role exists
  if (!user.role) {
    console.log("✗ FAIL: User has no role");
    return;
  }
  console.log(`✓ PASS: User has role: ${user.role.name}`);

  // Condition 7: Organization exists
  if (!user.organizationId) {
    console.log("✗ FAIL: User has no organization");
    return;
  }
  console.log("✓ PASS: User has organization");

  // Condition 8: Password comparison
  console.log("");
  console.log("Testing bcrypt password comparison...");
  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  
  if (!passwordMatches) {
    console.log("✗ FAIL: Password does not match");
    console.log("  This is the mismatch! Password hash != provided password");
    return;
  }
  console.log("✓ PASS: Password matches");

  // Success
  console.log("");
  console.log("✅ ALL CONDITIONS PASSED");
  console.log("User should be authorized successfully");
}

async function main() {
  try {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      throw new Error("ADMIN_PASSWORD not set");
    }
    
    await testAuthorize("admin@example.com", adminPassword);
    await prisma.$disconnect();
  } catch (error) {
    console.error("ERROR:", error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
