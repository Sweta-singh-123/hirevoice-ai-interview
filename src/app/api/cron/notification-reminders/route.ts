/**
 * Cron endpoint for generating interview reminder notifications.
 * Protected by INTERNAL_CRON_SECRET environment variable.
 *
 * Expected to be called every hour by Vercel Cron or similar.
 */

import { generateReminderNotifications } from "@/server/notifications/reminder-job";

export async function GET(request: Request) {
  // Verify the cron secret
  const authHeader = request.headers.get("authorization");
  const expectedSecret = `Bearer ${process.env.INTERNAL_CRON_SECRET}`;

  if (!process.env.INTERNAL_CRON_SECRET || authHeader !== expectedSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const result = await generateReminderNotifications();

    return Response.json({
      ok: true,
      dayBefore: result.dayBefore,
      hourBefore: result.hourBefore,
      errors: result.errors,
    });
  } catch (error) {
    console.error("[Cron] Reminder job failed:", error);
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
