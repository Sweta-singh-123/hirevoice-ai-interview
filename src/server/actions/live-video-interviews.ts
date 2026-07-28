"use server";

import { randomUUID } from "crypto";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { RecordNotFoundError } from "@/server/org-scope";
import { getVideoProvider } from "@/server/providers/livekit/service";
import { isLiveVideoEnabled } from "@/server/providers/livekit/config";
import { writeAuditLog } from "@/server/audit";
import { createInvitationToken } from "@/server/email/invitation-token";
import { getEmailService } from "@/server/email/email-service";
import { logEmailSend } from "@/server/email/email-log";
import { notifyLiveInterviewInvitation } from "@/server/notifications/notification-helpers";
import {
  generateLiveVideoRoomName,
  validateRecruiterAccess,
  validateCandidateAccess,
} from "@/server/live-video/validation";
import type { LiveVideoRoomStatus, LiveVideoParticipantRole, LiveVideoAttendanceOutcome } from "@/generated/prisma/client";
import { z } from "zod";

const scheduleInterviewSchema = z.object({
  applicationId: z.string().uuid(),
  scheduledAt: z.string().datetime(),
  timezone: z.string(),
  durationMinutes: z.number().int().min(15).max(480),
  instructions: z.string().optional(),
  interviewerId: z.string().uuid().optional(),
});

type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>;

export async function scheduleLiveVideoInterview(
  input: unknown,
): Promise<ActionResult<{ interviewId: string; roomName: string }>> {
  try {
    if (!isLiveVideoEnabled()) {
      return { ok: false, error: "Live video interviews are not enabled." };
    }

    const { session, organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_SCHEDULE);

    const parsed = scheduleInterviewSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid interview details." };
    }

    const data = parsed.data;
    const correlationId = randomUUID();

    // Validate application exists in organization
    const application = await db.candidateJobApplication.findFirst({
      where: {
        id: data.applicationId,
        candidate: { organizationId },
        job: { organizationId },
      },
      include: { candidate: true, job: true },
    });

    if (!application) {
      return { ok: false, error: "Application not found in your organization." };
    }

    // Validate interviewer is in organization
    if (data.interviewerId) {
      const interviewer = await db.user.count({
        where: { id: data.interviewerId, organizationId },
      });
      if (!interviewer) {
        return { ok: false, error: "Selected interviewer is not valid." };
      }
    }

    // Check for conflicting live video interviews
    const existingActive = await db.interview.findFirst({
      where: {
        applicationId: application.id,
        type: "LIVE_VIDEO",
        status: { in: ["NOT_SCHEDULED", "SCHEDULED", "IN_PROGRESS"] },
      },
    });

    if (existingActive) {
      return { ok: false, error: "A live video interview is already scheduled for this candidate." };
    }

    const roomName = generateLiveVideoRoomName(application.id);
    const interview = await db.$transaction(async (tx) => {
      const newInterview = await tx.interview.create({
        data: {
          applicationId: application.id,
          type: "LIVE_VIDEO",
          status: "SCHEDULED",
          scheduledAt: new Date(data.scheduledAt),
          durationMinutes: data.durationMinutes,
          timezone: data.timezone,
          instructions: data.instructions,
          organizationId,
          interviewerId: data.interviewerId,
        },
      });

      // Create LiveVideoRoom
      await tx.liveVideoRoom.create({
        data: {
          interviewId: newInterview.id,
          organizationId,
          status: "CREATED",
        },
      });

      return newInterview;
    });

    // Audit log
    await writeAuditLog(db, {
      action: "SCHEDULE_LIVE_VIDEO_INTERVIEW",
      entityType: "INTERVIEW",
      entityId: interview.id,
      organizationId,
      actorId: session.user.id,
      correlationId,
      metadata: { interviewType: "LIVE_VIDEO", candidateName: application.candidate.fullName },
      outcome: "SUCCESS",
    });

    return {
      ok: true,
      data: { interviewId: interview.id, roomName },
    };
  } catch (error) {
    return toActionError(error);
  }
}

export async function generateJoinToken(interviewId: string, role: "recruiter" | "candidate", userId?: string, candidateId?: string, organizationId?: string): Promise<ActionResult<{ token: string; roomName: string }>> {
  try {
    if (!isLiveVideoEnabled()) {
      return { ok: false, error: "Live video interviews are not enabled." };
    }

    // If not provided via params, get from session
    let orgId = organizationId;
    let uId = userId;
    let cId = candidateId;

    if (!orgId || !uId && role === "recruiter") {
      const { session, organizationId: sessionOrgId } = await requireOrgSession(PERMISSIONS.INTERVIEW_VIEW);
      orgId = sessionOrgId;
      uId = session.user.id;
    }

    // Fetch interview with organization isolation
    const interview = await db.interview.findFirst({
      where: { id: interviewId, organizationId: orgId },
      include: {
        application: { include: { candidate: true } },
        interviewer: true,
        liveVideoRoom: true,
      },
    });

    if (!interview) {
      throw new RecordNotFoundError("Interview");
    }

    // Validate access based on role
    if (role === "recruiter") {
      const isAuthorized = await validateRecruiterAccess(interview.interviewerId, uId!, orgId!);
      if (!isAuthorized) {
        return { ok: false, error: "You do not have permission to access this interview." };
      }
    } else if (role === "candidate") {
      // For candidate role, use the provided candidateId or assume it matches
      if (!cId) {
        return { ok: false, error: "Candidate ID is required for candidate access." };
      }
      const isAuthorized = await validateCandidateAccess(interview.application.candidateId, cId);
      if (!isAuthorized) {
        return { ok: false, error: "You do not have permission to access this interview." };
      }
    }

    // Check interview status
    if (interview.status !== "SCHEDULED" && interview.status !== "IN_PROGRESS") {
      return { ok: false, error: "This interview is not available to join." };
    }

    const provider = getVideoProvider();
    if (!provider) {
      return { ok: false, error: "Video provider is not available." };
    }

    const roomName = generateLiveVideoRoomName(interview.applicationId);
    const identity = `${role}-${role === "recruiter" ? interview.interviewerId : interview.application.candidateId}-${randomUUID().slice(0, 8)}`;

    const tokenResponse = await provider.createRoomToken({
      identity,
      name: role === "recruiter" ? interview.interviewer?.name || "Recruiter" : interview.application.candidate.fullName,
      metadata: {
        roomName,
        interviewId: interview.id,
        organizationId: orgId!,
        role,
        timestamp: Date.now(),
      },
      canPublish: true,
      canPublishData: true,
      canSubscribe: true,
    });

    return {
      ok: true,
      data: { token: tokenResponse.token, roomName },
    };
  } catch (error) {
    return toActionError(error);
  }
}

export async function markInterviewStarted(interviewId: string): Promise<ActionResult<void>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_SCHEDULE);

    const interview = await db.interview.findFirst({
      where: { id: interviewId, organizationId },
    });

    if (!interview) {
      throw new RecordNotFoundError("Interview");
    }

    await db.interview.update({
      where: { id: interviewId },
      data: { status: "IN_PROGRESS" },
    });

    const room = await db.liveVideoRoom.findFirst({
      where: { interviewId },
    });

    if (room) {
      await db.liveVideoRoom.update({
        where: { id: room.id },
        data: { status: "ACTIVE", startedAt: new Date() },
      });
    }

    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

export async function recordAttendance(
  interviewId: string,
  recruiterOutcome: LiveVideoAttendanceOutcome,
  candidateOutcome: LiveVideoAttendanceOutcome,
): Promise<ActionResult<void>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_SCHEDULE);

    const interview = await db.interview.findFirst({
      where: { id: interviewId, organizationId },
      include: { liveVideoRoom: true },
    });

    if (!interview) {
      throw new RecordNotFoundError("Interview");
    }

    if (!interview.liveVideoRoom) {
      return { ok: false, error: "Live video room not found for this interview." };
    }

    const endedAt = new Date();
    await db.$transaction(async (tx) => {
      // Update interview status
      await tx.interview.update({
        where: { id: interviewId },
        data: { status: "COMPLETED" },
      });

      // Update room status
      await tx.liveVideoRoom.update({
        where: { id: interview.liveVideoRoom!.id },
        data: { status: "COMPLETED", endedAt },
      });

      // Create or update attendance record
      const existing = await tx.liveVideoAttendance.findFirst({
        where: { roomId: interview.liveVideoRoom!.id },
      });

      if (existing) {
        await tx.liveVideoAttendance.update({
          where: { id: existing.id },
          data: {
            recruiterOutcome,
            candidateOutcome,
            recruiterLeftAt: endedAt,
            candidateLeftAt: endedAt,
          },
        });
      } else {
        await tx.liveVideoAttendance.create({
          data: {
            roomId: interview.liveVideoRoom!.id,
            organizationId,
            recruiterOutcome,
            candidateOutcome,
            recruiterLeftAt: endedAt,
            candidateLeftAt: endedAt,
          },
        });
      }
    });

    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}
