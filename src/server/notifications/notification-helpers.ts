/**
 * Helper functions for notification creation.
 */

import "server-only";

import { db } from "@/server/db";
import { createCandidateNotification, createStaffNotification } from "./notification-service";
import { notificationTemplates } from "./notification-templates";
import type { NotificationType } from "@/generated/prisma/client";

/**
 * Generate an idempotency key for an event.
 * Prevents duplicate notifications from retries.
 */
export function generateIdempotencyKey(
  eventType: NotificationType,
  resourceId: string,
  recipientId: string,
): string {
  return `${eventType}:${resourceId}:${recipientId}`;
}

/**
 * Notify candidate of interview assignment.
 */
export async function notifyInterviewAssigned(
  organizationId: string,
  candidateId: string,
  interviewId: string,
  jobTitle: string,
  scheduledAt: Date,
  durationMinutes: number,
): Promise<void> {
  const scheduledTime = new Date(scheduledAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  await createCandidateNotification(organizationId, candidateId, {
    type: "INTERVIEW_ASSIGNED",
    title: notificationTemplates.INTERVIEW_ASSIGNED.getTitle(jobTitle),
    message: notificationTemplates.INTERVIEW_ASSIGNED.getMessage(
      jobTitle,
      scheduledTime,
      durationMinutes,
    ),
    actionUrl: `/candidate/interviews/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("INTERVIEW_ASSIGNED", interviewId, candidateId),
  });
}

/**
 * Notify candidate of interview reschedule.
 */
export async function notifyInterviewRescheduled(
  organizationId: string,
  candidateId: string,
  interviewId: string,
  jobTitle: string,
  newScheduledAt: Date,
  durationMinutes: number,
): Promise<void> {
  const newTime = new Date(newScheduledAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  await createCandidateNotification(organizationId, candidateId, {
    type: "INTERVIEW_RESCHEDULED",
    title: notificationTemplates.INTERVIEW_RESCHEDULED.getTitle(),
    message: notificationTemplates.INTERVIEW_RESCHEDULED.getMessage(
      jobTitle,
      newTime,
      durationMinutes,
    ),
    actionUrl: `/candidate/interviews/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("INTERVIEW_RESCHEDULED", interviewId, candidateId),
  });
}

/**
 * Notify candidate of interview cancellation.
 */
export async function notifyInterviewCancelled(
  organizationId: string,
  candidateId: string,
  interviewId: string,
  jobTitle: string,
): Promise<void> {
  await createCandidateNotification(organizationId, candidateId, {
    type: "INTERVIEW_CANCELLED",
    title: notificationTemplates.INTERVIEW_CANCELLED.getTitle(),
    message: notificationTemplates.INTERVIEW_CANCELLED.getMessage(jobTitle),
    actionUrl: `/candidate/interviews/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("INTERVIEW_CANCELLED", interviewId, candidateId),
  });
}

/**
 * Notify recruiter that candidate started interview.
 */
export async function notifyCandidateStartedInterview(
  organizationId: string,
  recruiterId: string,
  interviewId: string,
  candidateName: string,
  jobTitle: string,
): Promise<void> {
  await createStaffNotification(organizationId, recruiterId, {
    type: "CANDIDATE_STARTED_INTERVIEW",
    title: notificationTemplates.CANDIDATE_STARTED_INTERVIEW.getTitle(candidateName),
    message: notificationTemplates.CANDIDATE_STARTED_INTERVIEW.getMessage(
      candidateName,
      jobTitle,
    ),
    actionUrl: `/dashboard/reports/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("CANDIDATE_STARTED_INTERVIEW", interviewId, recruiterId),
  });
}

/**
 * Notify recruiter that candidate completed interview.
 */
export async function notifyCandidateCompletedInterview(
  organizationId: string,
  recruiterId: string,
  interviewId: string,
  candidateName: string,
  jobTitle: string,
): Promise<void> {
  await createStaffNotification(organizationId, recruiterId, {
    type: "CANDIDATE_COMPLETED_INTERVIEW",
    title: notificationTemplates.CANDIDATE_COMPLETED_INTERVIEW.getTitle(candidateName),
    message: notificationTemplates.CANDIDATE_COMPLETED_INTERVIEW.getMessage(
      candidateName,
      jobTitle,
    ),
    actionUrl: `/dashboard/reports/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("CANDIDATE_COMPLETED_INTERVIEW", interviewId, recruiterId),
  });
}

/**
 * Notify recruiter of evaluation completion.
 */
export async function notifyEvaluationCompleted(
  organizationId: string,
  recruiterId: string,
  interviewId: string,
  candidateName: string,
): Promise<void> {
  await createStaffNotification(organizationId, recruiterId, {
    type: "EVALUATION_COMPLETED",
    title: notificationTemplates.EVALUATION_COMPLETED.getTitle(candidateName),
    message: notificationTemplates.EVALUATION_COMPLETED.getMessage(candidateName),
    actionUrl: `/dashboard/reports/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("EVALUATION_COMPLETED", interviewId, recruiterId),
  });
}

/**
 * Notify recruiter of evaluation failure.
 */
export async function notifyEvaluationFailed(
  organizationId: string,
  recruiterId: string,
  interviewId: string,
  candidateName: string,
  error: string,
): Promise<void> {
  await createStaffNotification(organizationId, recruiterId, {
    type: "EVALUATION_FAILED",
    title: notificationTemplates.EVALUATION_FAILED.getTitle(candidateName),
    message: notificationTemplates.EVALUATION_FAILED.getMessage(candidateName, error),
    actionUrl: `/dashboard/reports/${interviewId}`,
    relatedInterviewId: interviewId,
    metadata: { error },
    idempotencyKey: generateIdempotencyKey("EVALUATION_FAILED", interviewId, recruiterId),
  });
}

/**
 * Notify candidate of status update.
 */
export async function notifyStatusUpdated(
  organizationId: string,
  candidateId: string,
  statusLabel: string,
): Promise<void> {
  await createCandidateNotification(organizationId, candidateId, {
    type: "STATUS_UPDATED",
    title: notificationTemplates.STATUS_UPDATED.getTitle(statusLabel),
    message: notificationTemplates.STATUS_UPDATED.getMessage(statusLabel),
    actionUrl: `/candidate/dashboard`,
    metadata: { statusLabel },
    idempotencyKey: generateIdempotencyKey("STATUS_UPDATED", candidateId, candidateId),
  });
}

/**
 * Notify candidate that an offer has been sent.
 */
export async function notifyOfferSent(
  organizationId: string,
  candidateId: string,
  offerId: string,
  jobTitle: string,
): Promise<void> {
  await createCandidateNotification(organizationId, candidateId, {
    type: "OFFER_SENT",
    title: notificationTemplates.OFFER_SENT.getTitle(jobTitle),
    message: notificationTemplates.OFFER_SENT.getMessage(jobTitle),
    actionUrl: `/candidate/offers/${offerId}`,
    metadata: { offerId },
    idempotencyKey: generateIdempotencyKey("OFFER_SENT", offerId, candidateId),
  });
}

/**
 * Notify recruiter that candidate accepted an offer.
 */
export async function notifyOfferAccepted(
  organizationId: string,
  candidateId: string,
  offerId: string,
  jobTitle: string,
): Promise<void> {
  // Get recruiter/hiring manager for the job (simplified: notify any staff)
  const staff = await db.user.findFirst({
    where: { organizationId },
  });

  if (staff) {
    await createStaffNotification(organizationId, staff.id, {
      type: "OFFER_ACCEPTED",
      title: notificationTemplates.OFFER_ACCEPTED.getTitle(jobTitle),
      message: notificationTemplates.OFFER_ACCEPTED.getMessage(jobTitle),
      metadata: { offerId },
      idempotencyKey: generateIdempotencyKey("OFFER_ACCEPTED", offerId, staff.id),
    });
  }
}

/**
 * Notify recruiter that candidate declined an offer.
 */
export async function notifyOfferDeclined(
  organizationId: string,
  candidateId: string,
  offerId: string,
  jobTitle: string,
): Promise<void> {
  // Get recruiter/hiring manager for the job (simplified: notify any staff)
  const staff = await db.user.findFirst({
    where: { organizationId },
  });

  if (staff) {
    await createStaffNotification(organizationId, staff.id, {
      type: "OFFER_DECLINED",
      title: notificationTemplates.OFFER_DECLINED.getTitle(jobTitle),
      message: notificationTemplates.OFFER_DECLINED.getMessage(jobTitle),
      metadata: { offerId },
      idempotencyKey: generateIdempotencyKey("OFFER_DECLINED", offerId, staff.id),
    });
  }
}

/**
 * Notify candidate of live interview invitation.
 */
export async function notifyLiveInterviewInvitation(
  organizationId: string,
  candidateId: string,
  interviewId: string,
  jobTitle: string,
  scheduledAt: Date,
  recruiterName: string,
): Promise<void> {
  const scheduledTime = new Date(scheduledAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  await createCandidateNotification(organizationId, candidateId, {
    type: "LIVE_INTERVIEW_INVITATION",
    title: `Live Interview with ${recruiterName}`,
    message: `You have a live video interview scheduled for ${jobTitle} on ${scheduledTime} with ${recruiterName}.`,
    actionUrl: `/candidate/interviews/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("LIVE_INTERVIEW_INVITATION", interviewId, candidateId),
  });
}

/**
 * Notify candidate that live interview is starting soon.
 */
export async function notifyLiveInterviewStartingSoon(
  organizationId: string,
  candidateId: string,
  interviewId: string,
  jobTitle: string,
  minutesUntilStart: number,
): Promise<void> {
  await createCandidateNotification(organizationId, candidateId, {
    type: "LIVE_INTERVIEW_STARTING_SOON",
    title: "Your Interview is Starting Soon",
    message: `Your live video interview for ${jobTitle} starts in ${minutesUntilStart} minutes. Please join the waiting room.`,
    actionUrl: `/candidate/interviews/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("LIVE_INTERVIEW_STARTING_SOON", interviewId, candidateId),
  });
}

/**
 * Notify candidate that live interview is completed.
 */
export async function notifyLiveInterviewCompleted(
  organizationId: string,
  candidateId: string,
  interviewId: string,
  jobTitle: string,
): Promise<void> {
  await createCandidateNotification(organizationId, candidateId, {
    type: "LIVE_INTERVIEW_COMPLETED",
    title: "Interview Completed",
    message: `Your live video interview for ${jobTitle} has been completed. Thank you for your participation.`,
    actionUrl: `/candidate/interviews/${interviewId}`,
    relatedInterviewId: interviewId,
    idempotencyKey: generateIdempotencyKey("LIVE_INTERVIEW_COMPLETED", interviewId, candidateId),
  });
}
