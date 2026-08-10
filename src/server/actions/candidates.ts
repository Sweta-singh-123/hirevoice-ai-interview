"use server";

import { randomUUID, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { writeAuditLog } from "@/server/audit";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { RecordNotFoundError } from "@/server/org-scope";
import { addCandidateSchema, updateApplicationStageSchema } from "@/server/validation/candidate";
import { notifyStatusUpdated } from "@/server/notifications/notification-helpers";

function generatePassword(): string {
  return randomBytes(6).toString("base64url");
}

export async function addCandidate(
  input: unknown,
): Promise<ActionResult<{ candidateId: string; applicationId: string; portalPassword: string | null }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_CREATE);

    const parsed = addCandidateSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid candidate details." };
    }
    const data = parsed.data;
    const email = data.email.toLowerCase();
    const correlationId = randomUUID();

    // The job id came from the browser — confirm it actually belongs to the
    // caller's own organization before linking anything to it. Returning
    // the same generic "not found" for a wrong-org id as for a genuinely
    // missing one avoids revealing that a job with that id exists elsewhere.
    const job = await db.job.findFirst({ where: { id: data.jobId, organizationId } });
    if (!job) {
      throw new RecordNotFoundError("job");
    }

    // Re-applying an existing candidate to a new job must not silently reset
    // their portal password — only (re)issue one when they don't have one
    // yet, or staff explicitly typed a new one.
    const existingCandidate = await db.candidate.findUnique({
      where: { organizationId_email: { organizationId, email } },
      select: { passwordHash: true },
    });
    const shouldIssuePassword = !existingCandidate?.passwordHash || Boolean(data.password?.trim());
    const portalPassword = shouldIssuePassword ? data.password?.trim() || generatePassword() : null;
    const passwordHash = portalPassword ? await bcrypt.hash(portalPassword, 10) : undefined;

    const result = await db.$transaction(async (tx) => {
      // A Candidate is one row per person per organization; re-applying to
      // a different job within the same org reuses the same Candidate row
      // via a new CandidateJobApplication.
      const candidate = await tx.candidate.upsert({
        where: { organizationId_email: { organizationId, email } },
        update: {
          fullName: data.fullName,
          phone: data.phone,
          location: data.location,
          experienceSummary: data.experienceSummary,
          skills: data.skills,
          source: data.source,
          passwordHash,
        },
        create: {
          organizationId,
          fullName: data.fullName,
          email,
          phone: data.phone,
          location: data.location,
          experienceSummary: data.experienceSummary,
          skills: data.skills,
          source: data.source,
          passwordHash,
        },
      });

      const existingApplication = await tx.candidateJobApplication.findUnique({
        where: { candidateId_jobId: { candidateId: candidate.id, jobId: data.jobId } },
      });
      if (existingApplication) {
        return { ok: false as const, error: `${candidate.fullName} has already applied to this job.` };
      }

      const application = await tx.candidateJobApplication.create({
        data: {
          candidateId: candidate.id,
          jobId: data.jobId,
          recruiterId: session.user.id,
        },
      });

      if (data.notes && data.notes.length > 0) {
        await tx.recruiterNote.create({
          data: {
            authorId: session.user.id,
            candidateId: candidate.id,
            text: data.notes,
          },
        });
      }

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "candidate.create",
        entityType: "Candidate",
        entityId: candidate.id,
        newValue: { applicationId: application.id, jobId: data.jobId },
        correlationId,
      });

      return { ok: true as const, candidateId: candidate.id, applicationId: application.id };
    });

    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    return {
      ok: true,
      data: {
        candidateId: result.candidateId,
        applicationId: result.applicationId,
        portalPassword,
      },
    };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * (Re)issue a candidate's portal login password — for candidates created
 * before the portal existed (no passwordHash yet), or one who's forgotten
 * theirs. Returns the plaintext once so staff can share it directly.
 */
export async function resetCandidatePassword(
  candidateId: string,
  password?: string,
): Promise<ActionResult<{ portalPassword: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_CREATE);

    const candidate = await db.candidate.findFirst({
      where: { id: candidateId, organizationId, deletedAt: null },
    });
    if (!candidate) {
      throw new RecordNotFoundError("candidate");
    }

    const portalPassword = password?.trim() || generatePassword();
    const passwordHash = await bcrypt.hash(portalPassword, 10);

    await db.$transaction(async (tx) => {
      await tx.candidate.update({ where: { id: candidateId }, data: { passwordHash } });
      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "candidate.password.reset",
        entityType: "Candidate",
        entityId: candidateId,
        correlationId: randomUUID(),
      });
    });

    return { ok: true, data: { portalPassword } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function getCandidateDetails(candidateId: string): Promise<
  ActionResult<{
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    location: string | null;
    experienceSummary: string | null;
    skills: string[];
    source: string | null;
    applications: Array<{ id: string; jobTitle: string; stage: string }>;
  }>
> {
  try {
    const { organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

    const candidate = await db.candidate.findFirst({
      where: { id: candidateId, organizationId, deletedAt: null },
      include: { applications: { include: { job: true } } },
    });

    if (!candidate) {
      throw new RecordNotFoundError("candidate");
    }

    return {
      ok: true,
      data: {
        id: candidate.id,
        fullName: candidate.fullName,
        email: candidate.email,
        phone: candidate.phone,
        location: candidate.location,
        experienceSummary: candidate.experienceSummary,
        skills: candidate.skills,
        source: candidate.source,
        applications: candidate.applications.map((application) => ({
          id: application.id,
          jobTitle: application.job.title,
          stage: application.stage,
        })),
      },
    };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateApplicationStage(
  input: unknown,
): Promise<ActionResult<{ applicationId: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_CREATE);

    const parsed = updateApplicationStageSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid stage update." };
    }
    const { applicationId, newStage, notifyCandidate, candidateMessage } = parsed.data;
    const correlationId = randomUUID();

    // Verify application exists and belongs to this organization
    const application = await db.candidateJobApplication.findFirst({
      where: { id: applicationId, candidate: { organizationId }, job: { organizationId } },
      include: { candidate: true, job: true },
    });

    if (!application) {
      throw new RecordNotFoundError("application");
    }

    if (application.stage === newStage) {
      return { ok: false, error: "Application is already at this stage." };
    }

    // Only notify candidate for certain stage transitions
    const candidateVisibleStages = ["OFFER", "HIRED", "REJECTED"];
    const shouldNotify = notifyCandidate && candidateVisibleStages.includes(newStage);

    // Update stage in transaction
    await db.$transaction(async (tx) => {
      await tx.candidateJobApplication.update({
        where: { id: applicationId },
        data: { stage: newStage },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "application.stage.update",
        entityType: "CandidateJobApplication",
        entityId: applicationId,
        newValue: { stage: newStage, notifyCandidate: shouldNotify },
        correlationId,
      });
    });

    // Send candidate notification if requested and appropriate (fire-and-forget)
    if (shouldNotify) {
      try {
        const stageLabels: Record<string, string> = {
          OFFER: "Congratulations! You've received an offer",
          HIRED: "Welcome to the team! You've been hired",
          REJECTED: "Thank you for your interest in this role",
        };

        const statusLabel = stageLabels[newStage] || newStage;

        await notifyStatusUpdated(
          organizationId,
          application.candidate.id,
          statusLabel,
        );

        // Send email if explicit message provided or standard message for stage
        if (candidateMessage) {
          // In a real system, would send email here
          console.log(`[Candidates] Would send email to ${application.candidate.email}: ${candidateMessage}`);
        }
      } catch (notifError) {
        console.error("[Candidates] Failed to send status notification:", notifError);
      }
    }

    return { ok: true, data: { applicationId } };
  } catch (error) {
    return toActionError(error);
  }
}
