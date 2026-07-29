/**
 * ONE-TIME MIGRATION RUNNER
 *
 * This endpoint runs `prisma migrate deploy` once per deployment.
 * It's idempotent — running it multiple times is safe.
 * Should be deleted after the first production deployment succeeds.
 */

import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

let migrationRun = false;

export async function POST(req: Request) {
  try {
    // Safety: Only run once per process
    if (migrationRun) {
      return new Response(
        JSON.stringify({ status: "already_ran", message: "Migrations already executed in this process" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Run migrations
    const { stdout, stderr } = await execAsync("npx prisma migrate deploy");

    migrationRun = true;

    return new Response(
      JSON.stringify({
        status: "success",
        message: "Database migrations applied successfully",
        output: stdout,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    const message = error instanceof Error ? error.message : String(error);
    return new Response(
      JSON.stringify({
        status: "error",
        message: "Migration failed",
        error: message,
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
