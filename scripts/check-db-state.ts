import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  try {
    console.log("Checking database state in .env.production.local:");
    console.log("");

    const userCount = await prisma.user.count();
    const roleCount = await prisma.role.count();
    const permissionCount = await prisma.permission.count();
    const orgCount = await prisma.organization.count();

    console.log(`Users: ${userCount}`);
    console.log(`Roles: ${roleCount}`);
    console.log(`Permissions: ${permissionCount}`);
    console.log(`Organizations: ${orgCount}`);

    const admin = await prisma.user.findFirst({
      where: { email: "admin@example.com" },
      select: { email: true, isActive: true, role: { select: { name: true } } },
    });

    console.log("");
    if (admin) {
      console.log(`Admin user: ${admin.email}, Active: ${admin.isActive}, Role: ${admin.role?.name}`);
    } else {
      console.log("Admin user: NOT FOUND");
    }

    await prisma.$disconnect();
  } catch (error) {
    console.error("ERROR:", error instanceof Error ? error.message : String(error));
  }
}

main();
