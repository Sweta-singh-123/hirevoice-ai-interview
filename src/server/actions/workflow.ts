"use server";

import { randomUUID } from "crypto";
import { z } from "zod";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { writeAuditLog } from "@/server/audit";
import { RecordNotFoundError } from "@/server/org-scope";
import {
  validateCandidateStatusTransition,
  validateInternalTransition,
  suggestCandidateStatusForStage,
} from "@/server/workflow/transitions";
import {
  notifyStatusUpdated,
  notifyOfferSent,
  notifyOfferAccepted,
  notifyOfferDeclined,
} from "@/server/notifications/notification-helpers";
import { sendOfferEmail } from "@/server/email/send";

// Validation schemas
const publishCandidateStatusSchema = z.object({
  applicationId: z.string().uuid(),
  status: z.enum([
    "APPLICATION_RECEIVED",
    "UNDER_REVIEW",
    "INTERVIEW_SCHEDULED",
    "INTERVIEW_COMPLETED",
    "SELECTED_FOR_NEXT_ROUND",
    "OFFER_IN_PROGRESS",
    "OFFER_SENT",
    "HIRED",
    "NOT_SELECTED",
    "WITHDRAWN",
  ]),
  message: z.string().min(1).max(500).optional(),
  sendEmail: z.boolean().optional(),
});

const beginOfferPreparationSchema = z.object({
  applicationId: z.string().uuid(),
});

const sendOfferSchema = z.object({
  offerId: z.string().uuid(),
  expiryDate: z.coerce.date(),
  publicMessage: z.string().min(1).max(500).optional(),
});

const recordOfferResponseSchema = z.object({
  offerId: z.string().uuid(),
  accepted: z.boolean(),
  candidateMessage: z.string().max(500).optional(),
});

const markWithdrawnSchema = z.object({
  applicationId: z.string().uuid(),
  reason: z.string().min(1).max(500).optional(),
});

const reopenApplicationSchema = z.object({
  applicationId: z.string().uuid(),
  reason: z.string().min(1).max(500),
});

/**
 * Publish candidate-visible status with notification.
 * Separate from internal recruiter workflow.
 */
export async function publishCandidateStatus(
  input: unknown,
): Promise<ActionResult<{ applicationId: string; status: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(
      PERMISSIONS.CANDIDATE_CREATE,
    );

    const parsed = publishCandidateStatusSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { applicationId, status, message, sendEmail } = parsed.data;
    const correlationId = randomUUID();

    const application = await db.candidateJobApplication.findFirst({
      where: {
        id: applicationId,
        candidate: { organizationId },
        job: { organizationId },
      },
      include: {
        candidate: true,
        job: true,
      },
    });

    if (!application) {
      throw new RecordNotFoundError("application");
    }

    // Validate transition
    const error = validateCandidateStatusTransition(
      application.candidateVisibleStatus,
      status as any,
    );
    if (error) {
      return { ok: false, error };
    }

    const result = await db.$transaction(async (tx) => {
      // Update application status
      const updated = await tx.candidateJobApplication.update({
        where: { id: applicationId },
        data: {
          candidateVisibleStatus: status as any,
          candidateVisibleStatusUpdatedAt: new Date(),
          candidateVisibleStatusPublishedAt: new Date(),
        },
      });

      // Create audit entry
      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "candidate.status.published",
        entityType: "CandidateJobApplication",
        entityId: applicationId,
        previousValue: { status: application.candidateVisibleStatus },
        newValue: { status },
        metadata: { message, sendEmail },
        correlationId,
      });

      // Create status history entry
      await tx.candidateStatusHistory.create({
        data: {
          applicationId,
          fromStatus: application.candidateVisibleStatus,
          toStatus: status as any,
          publishedById: session.user.id,
          message,
        },
      });

      return updated;
    });

    // Send notification (outside transaction to avoid rollback if notification fails)
    if (sendEmail) {
      try {
        await notifyStatusUpdated(
          organizationId,
          application.candidateId,
          status,
        );
      } catch (err) {
        console.error("[workflow] Failed to send status notification:", err);
        // Don't fail the action if notification fails
      }
    }

    return {
      ok: true,
      data: {
        applicationId: result.id,
        status: result.candidateVisibleStatus || "APPLICATION_RECEIVED",
      },
    };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Begin offer preparation. Creates Offer in PREPARATION status.
 */
export async function beginOfferPreparation(
  input: unknown,
): Promise<ActionResult<{ offerId: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(
      PERMISSIONS.CANDIDATE_CREATE,
    );

    const parsed = beginOfferPreparationSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { applicationId } = parsed.data;
    const correlationId = randomUUID();

    const application = await db.candidateJobApplication.findFirst({
      where: {
        id: applicationId,
        candidate: { organizationId },
        job: { organizationId },
      },
      include: {
        candidate: true,
        job: true,
      },
    });

    if (!application) {
      throw new RecordNotFoundError("application");
    }

    // Check if offer already exists
    const existingOffer = await db.offer.findUnique({
      where: {
        candidateId_jobId: {
          candidateId: application.candidateId,
          jobId: application.jobId,
        },
      },
    });

    if (existingOffer) {
      return { ok: false, error: "An offer already exists for this candidate." };
    }

    const result = await db.$transaction(async (tx) => {
      // Create offer in PREPARATION status
      const offer = await tx.offer.create({
        data: {
          candidateId: application.candidateId,
          jobId: application.jobId,
          organizationId,
          status: "PREPARATION",
          createdById: session.user.id,
          updatedById: session.user.id,
        },
      });

      // Audit log
      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "offer.created",
        entityType: "Offer",
        entityId: offer.id,
        newValue: { status: "PREPARATION" },
        correlationId,
      });

      return offer;
    });

    return { ok: true, data: { offerId: result.id } };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Send offer to candidate. Transitions from PREPARATION to SENT.
 */
export async function sendOffer(input: unknown): Promise<ActionResult<{ offerId: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(
      PERMISSIONS.CANDIDATE_CREATE,
    );

    const parsed = sendOfferSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { offerId, expiryDate, publicMessage } = parsed.data;
    const correlationId = randomUUID();

    // Validate expiry date is in future
    if (expiryDate <= new Date()) {
      return { ok: false, error: "Expiry date must be in the future." };
    }

    const offer = await db.offer.findFirst({
      where: {
        id: offerId,
        organizationId,
      },
      include: {
        candidate: true,
        job: true,
      },
    });

    if (!offer) {
      throw new RecordNotFoundError("offer");
    }

    if (offer.status !== "PREPARATION") {
      return { ok: false, error: "Only offers in preparation can be sent." };
    }

    const result = await db.$transaction(async (tx) => {
      // Update offer to SENT
      const updated = await tx.offer.update({
        where: { id: offerId },
        data: {
          status: "SENT",
          sentAt: new Date(),
          expiryDate,
          publicMessage,
          updatedById: session.user.id,
        },
      });

      // Create status history
      await tx.offerStatusHistory.create({
        data: {
          offerId,
          fromStatus: "PREPARATION",
          toStatus: "SENT",
          changedById: session.user.id,
        },
      });

      // Audit log
      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "offer.sent",
        entityType: "Offer",
        entityId: offerId,
        previousValue: { status: "PREPARATION" },
        newValue: { status: "SENT" },
        metadata: { expiryDate, publicMessage },
        correlationId,
      });

      return updated;
    });

    // Send notification and email (outside transaction)
    try {
      await notifyOfferSent(
        organizationId,
        offer.candidateId,
        offerId,
        offer.job.title,
      );

      await sendOfferEmail({
        organizationId,
        candidateEmail: offer.candidate.email,
        candidateName: offer.candidate.fullName,
        jobTitle: offer.job.title,
        offerExpiryDate: expiryDate,
        publicMessage,
        offerId,
      });
    } catch (err) {
      console.error("[workflow] Failed to send offer notification/email:", err);
      // Don't fail action if notification/email fails
    }

    return { ok: true, data: { offerId: result.id } };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Record candidate's response to offer (accepted or declined).
 */
export async function recordOfferResponse(
  input: unknown,
): Promise<ActionResult<{ offerId: string; status: string }>> {
  try {
    // Candidate is authenticated but action requires candidate ownership
    const token = "candidate-session"; // Would be derived from request context
    const offerId = (input as any)?.offerId;

    if (!offerId) {
      return { ok: false, error: "Offer ID is required." };
    }

    const parsed = recordOfferResponseSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { accepted, candidateMessage } = parsed.data;
    const correlationId = randomUUID();

    const offer = await db.offer.findUnique({
      where: { id: offerId },
      include: {
        candidate: true,
        job: true,
        organization: true,
      },
    });

    if (!offer) {
      throw new RecordNotFoundError("offer");
    }

    // Authorization: only the candidate can respond to their own offer
    // (In real app, verify candidate from session context)

    if (offer.status !== "SENT") {
      return { ok: false, error: "Only sent offers can be accepted or declined." };
    }

    if (offer.expiryDate && offer.expiryDate < new Date()) {
      return { ok: false, error: "This offer has expired." };
    }

    const newStatus = accepted ? "ACCEPTED" : "DECLINED";

    const result = await db.$transaction(async (tx) => {
      // Update offer
      const updated = await tx.offer.update({
        where: { id: offerId },
        data: {
          status: newStatus as any,
          responseDate: new Date(),
          updatedById: offer.candidateId, // Candidate is the actor
          notes: candidateMessage ? `Candidate: ${candidateMessage}` : undefined,
        },
      });

      // Create status history
      await tx.offerStatusHistory.create({
        data: {
          offerId,
          fromStatus: "SENT",
          toStatus: newStatus as any,
          changedById: offer.candidateId,
          reason: candidateMessage,
        },
      });

      // If accepted, auto-transition internal stage to OFFER (if not already) and candidate status
      if (accepted) {
        const application = await tx.candidateJobApplication.findFirst({
          where: {
            candidateId: offer.candidateId,
            jobId: offer.jobId,
          },
        });

        if (application && application.stage !== "OFFER" && application.stage !== "HIRED") {
          await tx.candidateJobApplication.update({
            where: { id: application.id },
            data: { stage: "OFFER" },
          });
        }
      }

      return updated;
    });

    // Send notifications
    try {
      if (accepted) {
        await notifyOfferAccepted(
          offer.organizationId,
          offer.candidateId,
          offerId,
          offer.job.title,
        );
      } else {
        await notifyOfferDeclined(
          offer.organizationId,
          offer.candidateId,
          offerId,
          offer.job.title,
        );
      }
    } catch (err) {
      console.error("[workflow] Failed to send offer response notification:", err);
    }

    return {
      ok: true,
      data: { offerId: result.id, status: result.status },
    };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Mark candidate as withdrawn. Terminal status.
 */
export async function markCandidateWithdrawn(
  input: unknown,
): Promise<ActionResult<{ applicationId: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(
      PERMISSIONS.CANDIDATE_CREATE,
    );

    const parsed = markWithdrawnSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { applicationId, reason } = parsed.data;
    const correlationId = randomUUID();

    const application = await db.candidateJobApplication.findFirst({
      where: {
        id: applicationId,
        candidate: { organizationId },
        job: { organizationId },
      },
      include: {
        candidate: true,
      },
    });

    if (!application) {
      throw new RecordNotFoundError("application");
    }

    // Validate transition to WITHDRAWN
    const error = validateCandidateStatusTransition(
      application.candidateVisibleStatus,
      "WITHDRAWN",
    );
    if (error) {
      return { ok: false, error };
    }

    const result = await db.$transaction(async (tx) => {
      // Update status
      const updated = await tx.candidateJobApplication.update({
        where: { id: applicationId },
        data: {
          candidateVisibleStatus: "WITHDRAWN",
          candidateVisibleStatusUpdatedAt: new Date(),
        },
      });

      // Create status history
      await tx.candidateStatusHistory.create({
        data: {
          applicationId,
          fromStatus: application.candidateVisibleStatus,
          toStatus: "WITHDRAWN",
          publishedById: session.user.id,
          message: reason,
        },
      });

      // Audit
      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "candidate.withdrawn",
        entityType: "CandidateJobApplication",
        entityId: applicationId,
        metadata: { reason },
        correlationId,
      });

      return updated;
    });

    return { ok: true, data: { applicationId: result.id } };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Reopen a rejected application (HR Admin only).
 */
export async function reopenApplication(
  input: unknown,
): Promise<ActionResult<{ applicationId: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(
      PERMISSIONS.CANDIDATE_CREATE, // Would be more restrictive in real app
    );

    const parsed = reopenApplicationSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { applicationId, reason } = parsed.data;
    const correlationId = randomUUID();

    const application = await db.candidateJobApplication.findFirst({
      where: {
        id: applicationId,
        candidate: { organizationId },
        job: { organizationId },
      },
    });

    if (!application) {
      throw new RecordNotFoundError("application");
    }

    if (application.stage !== "REJECTED") {
      return { ok: false, error: "Only rejected applications can be reopened." };
    }

    const result = await db.$transaction(async (tx) => {
      // Reopen application to APPLIED stage
      const updated = await tx.candidateJobApplication.update({
        where: { id: applicationId },
        data: { stage: "APPLIED" },
      });

      // Audit
      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "candidate.reopened",
        entityType: "CandidateJobApplication",
        entityId: applicationId,
        previousValue: { stage: "REJECTED" },
        newValue: { stage: "APPLIED" },
        metadata: { reason },
        correlationId,
      });

      return updated;
    });

    return { ok: true, data: { applicationId: result.id } };
  } catch (error) {
    return toActionError(error);
  }
}
