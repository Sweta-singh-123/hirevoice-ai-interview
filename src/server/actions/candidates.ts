"use server";

import { randomUUID } from "crypto";
import { writeAuditLog } from "@/server/audit";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { RecordNotFoundError } from "@/server/org-scope";
import { addCandidateSchema } from "@/server/validation/candidate";

export async function addCandidate(
  input: unknown,
): Promise<ActionResult<{ candidateId: string; applicationId: string }>> {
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

    return { ok: true, data: { candidateId: result.candidateId, applicationId: result.applicationId } };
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
