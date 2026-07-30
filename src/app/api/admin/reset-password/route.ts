import "server-only";
import { db } from "@/server/db";
import bcrypt from "bcryptjs";

const PASSWORD_HASH_COST = 10;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const adminEmail = body.adminEmail?.toLowerCase();
    const adminPassword = body.adminPassword;

    const envAdminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
    const envAdminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword || !envAdminEmail || !envAdminPassword) {
      return new Response(
        JSON.stringify({
          status: "error",
          message: "Missing required fields: adminEmail, adminPassword",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (adminEmail !== envAdminEmail || adminPassword !== envAdminPassword) {
      return new Response(
        JSON.stringify({
          status: "error",
          message: "Invalid admin credentials",
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log("[reset-password] Creating password hash...");
    const passwordHash = await bcrypt.hash(adminPassword, PASSWORD_HASH_COST);

    console.log("[reset-password] Updating user password...");
    const result = await db.user.update({
      where: { email: adminEmail },
      data: { passwordHash },
    });

    console.log("[reset-password] ✓ Password updated successfully");
    return new Response(
      JSON.stringify({
        status: "success",
        message: "Admin password reset successfully",
        userEmail: result.email,
        updated: new Date().toISOString(),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("[reset-password] Error:", error);
    return new Response(
      JSON.stringify({
        status: "error",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
