/**
 * Reminder notification job.
 * Generates "interview starting soon" notifications at 24h and 1h intervals.
 * Must be called by a scheduled cron job.
 */

import "server-only";

import { db } from "@/server/db";
import { createCandidateNotification } from "./notification-service";
import { notificationTemplates } from "./notification-templates";
import { generateIdempotencyKey } from "./notification-helpers";

const REMINDER_INTERVALS = {
  DAY_BEFORE: { hours: 24, minutes: 0 },
  HOUR_BEFORE: { hours: 1, minutes: 0 },
} as const;

/**
 * Generate reminder notifications for interviews starting soon.
 * Called by a scheduled cron job (ideally Vercel Cron or similar).
 * Idempotent: safe to call multiple times without creating duplicates.
 *
 * Returns count of reminders created.
 */
export async function generateReminderNotifications(): Promise<{
  dayBefore: number;
  hourBefore: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let dayBefore = 0;
  let hourBefore = 0;

  try {
    // Find interviews scheduled for 24 hours from now
    const now = new Date();
    const dayAhead = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const hourAhead = new Date(now.getTime() + 60 * 60 * 1000);
    const hourAndOneMinute = new Date(now.getTime() + 61 * 60 * 1000);

    // 24-hour reminders: scheduled between now+24h and now+24h+1min
    const dayBeforeInterviews = await db.interview.findMany({
      where: {
        status: "SCHEDULED",
        scheduledAt: {
          gte: dayAhead,
          lte: new Date(dayAhead.getTime() + 60 * 1000),
        },
        deletedAt: null,
      },
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
          },
        },
      },
    });

    for (const interview of dayBeforeInterviews) {
      try {
        await createCandidateNotification(
          interview.organizationId,
          interview.application.candidate.id,
          {
            type: "INTERVIEW_STARTING_SOON",
            title: notificationTemplates.INTERVIEW_STARTING_SOON.getTitle(),
            message: notificationTemplates.INTERVIEW_STARTING_SOON.getMessage(
              interview.application.job?.title || "interview",
              24 * 60,
            ),
            actionUrl: `/candidate/interviews/${interview.id}`,
            relatedInterviewId: interview.id,
            idempotencyKey: generateIdempotencyKey(
              "INTERVIEW_STARTING_SOON",
              `${interview.id}:24h`,
              interview.application.candidate.id,
            ),
          },
        );
        dayBefore++;
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes("duplicate")
        ) {
          // Already notified, skip
          dayBefore++;
        } else {
          errors.push(
            `Failed to create 24h reminder for interview ${interview.id}: ${
              error instanceof Error ? error.message : "Unknown error"
            }`,
          );
        }
      }
    }

    // 1-hour reminders: scheduled between now+1h and now+1h+1min
    const hourBeforeInterviews = await db.interview.findMany({
      where: {
        status: "SCHEDULED",
        scheduledAt: {
          gte: hourAhead,
          lte: hourAndOneMinute,
        },
        deletedAt: null,
      },
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
          },
        },
      },
    });

    for (const interview of hourBeforeInterviews) {
      try {
        await createCandidateNotification(
          interview.organizationId,
          interview.application.candidate.id,
          {
            type: "INTERVIEW_STARTING_SOON",
            title: notificationTemplates.INTERVIEW_STARTING_SOON.getTitle(),
            message: notificationTemplates.INTERVIEW_STARTING_SOON.getMessage(
              interview.application.job?.title || "interview",
              60,
            ),
            actionUrl: `/candidate/interviews/${interview.id}`,
            relatedInterviewId: interview.id,
            idempotencyKey: generateIdempotencyKey(
              "INTERVIEW_STARTING_SOON",
              `${interview.id}:1h`,
              interview.application.candidate.id,
            ),
          },
        );
        hourBefore++;
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes("duplicate")
        ) {
          // Already notified, skip
          hourBefore++;
        } else {
          errors.push(
            `Failed to create 1h reminder for interview ${interview.id}: ${
              error instanceof Error ? error.message : "Unknown error"
            }`,
          );
        }
      }
    }
  } catch (error) {
    errors.push(
      `Critical error in reminder job: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }

  return { dayBefore, hourBefore, errors };
}
