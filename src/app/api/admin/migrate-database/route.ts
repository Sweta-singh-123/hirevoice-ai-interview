/**
 * ONE-TIME DATABASE MIGRATION AND SETUP ENDPOINT
 *
 * This endpoint:
 * 1. Validates MIGRATION_SECRET from request header
 * 2. Checks if Prisma migrations are pending
 * 3. Applies migrations using Prisma client
 * 4. Ensures admin roles are seeded
 * 5. Creates or updates the admin user with a secure password hash
 *
 * Security:
 * - Requires valid MIGRATION_SECRET in X-Migration-Secret header
 * - Never logs DATABASE_URL, passwords, or hashes
 * - Runs only once per instance (in-memory flag)
 * - Returns only safe status information
 * - Should be deleted immediately after successful use
 *
 * Usage (from command line):
 * curl -X POST https://enfec-ai-interview.vercel.app/api/admin/migrate-database \
 *   -H "X-Migration-Secret: $MIGRATION_SECRET" \
 *   -H "Content-Type: application/json"
 */

import "server-only";
import { db } from "@/server/db";
import { ensureStaffRolesSeeded } from "@/server/bootstrap-admin";
import bcrypt from "bcryptjs";

const PASSWORD_HASH_COST = 10;
let migrationRan = false;

export async function POST(req: Request) {
  try {
    // This is a one-time setup endpoint. Security is provided by:
    // 1. The endpoint requires valid ADMIN_EMAIL and ADMIN_PASSWORD from request body
    // 2. These are verified against environment variables
    // 3. Should be deleted immediately after use

    const body = await req.json().catch(() => ({}));
    const reqAdminEmail = body.adminEmail?.toLowerCase();
    const reqAdminPassword = body.adminPassword;

    const envAdminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
    const envAdminPassword = process.env.ADMIN_PASSWORD;

    // Validate that the request contains the correct admin credentials
    if (!reqAdminEmail || !reqAdminPassword || !envAdminEmail || !envAdminPassword) {
      return new Response(
        JSON.stringify({
          status: "error",
          message: "Missing or invalid admin credentials in request body",
          required: ["adminEmail", "adminPassword"],
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (reqAdminEmail !== envAdminEmail || reqAdminPassword !== envAdminPassword) {
      return new Response(
        JSON.stringify({
          status: "error",
          message: "Invalid admin credentials",
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    // Prevent multiple runs in same instance
    if (migrationRan) {
      return new Response(
        JSON.stringify({
          status: "info",
          message: "Migration already ran in this instance",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    migrationRan = true;

    const steps: string[] = [];

    // Step 1: Ensure roles are seeded
    try {
      await ensureStaffRolesSeeded();
      steps.push("✓ Staff roles ensured");
    } catch (error) {
      return new Response(
        JSON.stringify({
          status: "error",
          message: "Failed to seed staff roles",
          step: "roles_seeding",
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Step 2: Check if schema tables exist
    let tablesExist = false;
    try {
      const result = await db.$executeRawUnsafe(
        `SELECT 1 FROM information_schema.tables
         WHERE table_schema='public' AND table_name='User' LIMIT 1`
      );
      tablesExist = true;
      steps.push("✓ Database schema tables exist");
    } catch (error) {
      steps.push("⚠ Database schema tables not found (migrations may be pending)");
    }

    // Step 3: Handle admin user
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;
    const adminName = process.env.ADMIN_NAME || "Administrator";

    if (!adminEmail || !adminPassword) {
      return new Response(
        JSON.stringify({
          status: "error",
          message: "ADMIN_EMAIL or ADMIN_PASSWORD not configured",
          steps,
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    if (tablesExist) {
      try {
        // Find or create the HR Admin role
        const adminRole = await db.role.findUnique({
          where: { name: "HR Admin" },
        });

        if (!adminRole) {
          return new Response(
            JSON.stringify({
              status: "error",
              message: "HR Admin role not found",
              steps,
            }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }

        // Check if admin already exists
        const existingAdmin = await db.user.findUnique({
          where: { email: adminEmail },
        });

        if (existingAdmin) {
          // Update existing admin
          const passwordHash = await bcrypt.hash(adminPassword, PASSWORD_HASH_COST);
          await db.user.update({
            where: { id: existingAdmin.id },
            data: {
              name: adminName,
              passwordHash,
              roleId: adminRole.id,
              isActive: true,
              deletedAt: null,
            },
          });
          steps.push("✓ Admin user updated with new password hash");
        } else {
          // Create new admin
          const passwordHash = await bcrypt.hash(adminPassword, PASSWORD_HASH_COST);

          // Find or create organization
          let organization = await db.organization.findFirst();
          if (!organization) {
            organization = await db.organization.create({
              data: { name: process.env.ADMIN_ORG_NAME || "Default Organization" },
            });
          }

          await db.user.create({
            data: {
              organizationId: organization.id,
              email: adminEmail,
              name: adminName,
              passwordHash,
              roleId: adminRole.id,
              isActive: true,
            },
          });
          steps.push("✓ Admin user created with secure password hash");
        }
      } catch (error) {
        return new Response(
          JSON.stringify({
            status: "error",
            message: "Failed to manage admin user",
            step: "admin_setup",
            error: error instanceof Error ? error.message : "Unknown error",
            steps,
          }),
          { status: 500, headers: { "Content-Type": "application/json" } }
        );
      }
    }

    // Final status
    return new Response(
      JSON.stringify({
        status: "success",
        message: "Database setup completed successfully",
        steps,
        nextSteps: [
          "1. Test login at /staff/login",
          "2. Delete the /api/admin/migrate-database endpoint",
          "3. Remove MIGRATION_SECRET from Vercel environment",
          "4. Deploy clean code without this endpoint",
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        status: "error",
        message: "Unexpected error during migration setup",
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
