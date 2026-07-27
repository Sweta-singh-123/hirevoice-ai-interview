"use server";

import { randomUUID } from "crypto";
import { writeAuditLog } from "@/server/audit";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { RecordNotFoundError } from "@/server/org-scope";
import { generateUniqueInterviewUid } from "@/server/uid";
import { scheduleInterviewSchema, searchInterviewsSchema } from "@/server/validation/interview";
import { createInvitationToken } from "@/server/email/invitation-token";
import { getEmailService } from "@/server/email/email-service";
import { logEmailSend } from "@/server/email/email-log";
import { notifyInterviewAssigned } from "@/server/notifications/notification-helpers";

const DEFAULT_UID_VALIDITY_DAYS = 7;

export async function scheduleInterview(
  input: unknown,
): Promise<ActionResult<{ interviewId: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_SCHEDULE);

    const parsed = scheduleInterviewSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid interview details." };
    }
    const data = parsed.data;
    const correlationId = randomUUID();

    // The candidate/job/interviewer ids came from the browser — every one
    // of them must resolve inside the caller's own organization before any
    // write happens.
    const application = await db.candidateJobApplication.findFirst({
      where: {
        candidateId: data.candidateId,
        jobId: data.jobId,
        candidate: { organizationId },
        job: { organizationId },
      },
    });
    if (!application) {
      return { ok: false, error: "This candidate has not applied to that job yet." };
    }

    if (data.interviewerId) {
      const interviewerValid = await db.user.count({
        where: { id: data.interviewerId, organizationId },
      });
      if (!interviewerValid) {
        return { ok: false, error: "Selected interviewer is not valid." };
      }
    }

    // Idempotency: submitting the same "schedule" action twice (double
    // click, retried request) for the same candidate/job/type should not
    // create two active interviews.
    const existingActive = await db.interview.findFirst({
      where: {
        applicationId: application.id,
        type: data.interviewType,
        status: { in: ["NOT_SCHEDULED", "SCHEDULED", "IN_PROGRESS"] },
      },
    });
    if (existingActive) {
      return {
        ok: false,
        error: "An active interview of this type is already scheduled for this candidate.",
      };
    }

    const interview = await db.$transaction(async (tx) => {
      // Get or create default AI agent for this organization
      let agent = await tx.interviewAgent.findFirst({
        where: {
          organizationId,
          name: "Default AI Agent",
        },
        include: { AgentVoiceConfig: true },
      });

      if (!agent) {
        const newAgent = await tx.interviewAgent.create({
          data: {
            organizationId,
            name: "Default AI Agent",
            description: "Default AI interviewer for voice interviews",
            AgentVoiceConfig: {
              create: {
                provider: "MOCK",
                model: "default",
                language: data.language || "en",
                speaker: "default",
              },
            },
          },
          include: { AgentVoiceConfig: true },
        });
        agent = newAgent;
      } else if (!agent.AgentVoiceConfig) {
        // If agent doesn't have voice config, create one
        const voiceConfig = await tx.agentVoiceConfig.create({
          data: {
            agentId: agent.id,
            provider: "MOCK",
            model: "default",
            language: data.language || "en",
            speaker: "default",
          },
        });
        agent.AgentVoiceConfig = voiceConfig;
      }

      const created = await tx.interview.create({
        data: {
          organizationId,
          applicationId: application.id,
          templateId: data.templateId,
          type: data.interviewType,
          status: "SCHEDULED",
          scheduledAt: data.scheduledAt,
          durationMinutes: data.durationMinutes,
          timezone: data.timezone,
          language: data.language,
          expiryDate: data.expiryDate,
          instructions: data.instructions,
          recordingEnabled: data.recordingEnabled,
          interviewerId: data.interviewerId,
          agentId: agent!.id,
        },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "interview.schedule",
        entityType: "Interview",
        entityId: created.id,
        newValue: { scheduledAt: data.scheduledAt.toISOString(), type: data.interviewType },
        correlationId,
      });

      return created;
    });

    // Send invitation email after interview is created
    try {
      const fullInterview = await db.interview.findUnique({
        where: { id: interview.id },
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
            },
          },
        },
      });

      if (fullInterview && fullInterview.application.candidate) {
        const candidate = fullInterview.application.candidate;
        const job = fullInterview.application.job;

        // Create invitation token
        const inviteToken = await createInvitationToken(
          interview.id,
          candidate.id,
        );

        // Send invitation email
        const emailService = getEmailService();
        const emailResult = await emailService.sendInterviewInvitation({
          candidateName: candidate.fullName,
          email: candidate.email,
          jobRole: job?.title || "Position",
          scheduledAt: data.scheduledAt,
          timezone: data.timezone || "UTC",
          durationMinutes: data.durationMinutes,
          interviewType: data.interviewType,
          recruiterName: session.user.name || "Recruiter",
          inviteToken,
          appBaseUrl: process.env.APP_BASE_URL || "http://localhost:3000",
        });

        await logEmailSend("interview-invitation", candidate.email, emailResult, {
          interviewId: interview.id,
          candidateId: candidate.id,
        });

        // Send in-app notification
        try {
          await notifyInterviewAssigned(
            organizationId,
            candidate.id,
            interview.id,
            job?.title || "Interview",
            data.scheduledAt,
            data.durationMinutes,
          );
        } catch (notifError) {
          console.error("[Interview] Failed to send notification:", notifError);
          // Don't fail the flow if notification fails
        }

        console.log("[Interview] Invitation sent", {
          interviewId: interview.id,
          candidateEmail: candidate.email,
          emailStatus: emailResult.ok ? "success" : emailResult.error,
        });
      }
    } catch (emailError) {
      // Log email error but don't fail the interview creation
      console.error("[Interview] Failed to send invitation email:", emailError);
    }

    return { ok: true, data: { interviewId: interview.id } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function generateUid(
  interviewId: string,
): Promise<ActionResult<{ uid: string; expiresAt: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_SCHEDULE);
    const correlationId = randomUUID();

    const interview = await db.interview.findFirst({
      where: { id: interviewId, organizationId },
      include: { uid: true },
    });
    if (!interview) {
      throw new RecordNotFoundError("interview");
    }

    // Idempotency: if a still-valid UID already exists for this interview,
    // return it rather than silently minting and swapping in a new one —
    // the previous UID may already have been sent to the candidate.
    const existing = interview.uid;
    if (existing && !existing.revoked && existing.expiresAt > new Date() && existing.usageStatus !== "USED") {
      return { ok: true, data: { uid: existing.uid, expiresAt: existing.expiresAt.toISOString() } };
    }

    const uid = await generateUniqueInterviewUid();
    const expiresAt =
      interview.expiryDate ??
      new Date(Date.now() + DEFAULT_UID_VALIDITY_DAYS * 24 * 60 * 60 * 1000);

    const record = await db.$transaction(async (tx) => {
      const created = await tx.interviewUID.upsert({
        where: { interviewId },
        create: { interviewId, uid, expiresAt },
        update: { uid, expiresAt, revoked: false, usageStatus: "UNUSED" },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "interview.uid.generate",
        entityType: "InterviewUID",
        entityId: created.id,
        newValue: { interviewId },
        correlationId,
      });

      return created;
    });

    return { ok: true, data: { uid: record.uid, expiresAt: record.expiresAt.toISOString() } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function searchInterviews(input: unknown): Promise<
  ActionResult<
    Array<{
      id: string;
      uid: string | null;
      candidateName: string;
      jobTitle: string;
      status: string;
      scheduledAt: string | null;
    }>
  >
> {
  try {
    const { organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_VIEW);

    const parsed = searchInterviewsSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid search input." };
    }
    const { query, status } = parsed.data;

    const interviews = await db.interview.findMany({
      where: {
        organizationId,
        deletedAt: null,
        ...(status ? { status } : {}),
        ...(query
          ? {
              OR: [
                { uid: { uid: { contains: query, mode: "insensitive" } } },
                {
                  application: {
                    candidate: { fullName: { contains: query, mode: "insensitive" } },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        uid: true,
        application: { include: { candidate: true, job: true } },
      },
      orderBy: { scheduledAt: "desc" },
      take: 50,
    });

    return {
      ok: true,
      data: interviews.map((interview) => ({
        id: interview.id,
        uid: interview.uid?.uid ?? null,
        candidateName: interview.application.candidate.fullName,
        jobTitle: interview.application.job.title,
        status: interview.status,
        scheduledAt: interview.scheduledAt?.toISOString() ?? null,
      })),
    };
  } catch (error) {
    return toActionError(error);
  }
}
