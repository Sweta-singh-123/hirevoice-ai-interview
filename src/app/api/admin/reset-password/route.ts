import "server-only";
import { db } from "@/server/db";
import bcrypt from "bcryptjs";

const PASSWORD_HASH_COST = 10;

export async function POST(req: Request) {
  // Disabled unless ADMIN_RESET_SECRET is set, and then only with the matching header.
  const secret = process.env.ADMIN_RESET_SECRET;
  if (!secret || req.headers.get("x-reset-secret") !== secret) {
    return new Response(null, { status: 404 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const newPassword = body.newPassword;
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

    if (!newPassword || !adminEmail) {
      return new Response(
        JSON.stringify({
          status: "error",
          message: "Missing newPassword in request body",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log("[reset-password] Creating password hash for:", adminEmail);
    const passwordHash = await bcrypt.hash(newPassword, PASSWORD_HASH_COST);

    console.log("[reset-password] Updating user password in Vercel database...");
    const result = await db.user.update({
      where: { email: adminEmail },
      data: { passwordHash },
    });

    console.log("[reset-password] ✓ Password updated successfully in Vercel database");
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
