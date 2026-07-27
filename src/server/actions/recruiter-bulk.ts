"use server";

import { randomUUID } from "crypto";
import { z } from "zod";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { writeAuditLog } from "@/server/audit";
import {
  bulkShortlistSchema,
  bulkRejectSchema,
  bulkNextRoundSchema,
  recruiterNoteSchema,
} from "@/server/validation/candidate";

export async function bulkShortlistCandidates(input: unknown): Promise<
  ActionResult<{ count: number }>
> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_CREATE);

    const parsed = bulkShortlistSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { candidateIds, jobId } = parsed.data;
    const correlationId = randomUUID();

    // Verify job exists and belongs to org
    const job = await db.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      return { ok: false, error: "Job not found." };
    }

    // Re-query and validate all applications server-side
    const applications = await db.candidateJobApplication.findMany({
      where: {
        candidateId: { in: candidateIds },
        jobId,
        candidate: { organizationId },
        job: { organizationId },
      },
    });

    if (applications.length === 0) {
      return { ok: false, error: "No valid candidates found." };
    }

    // Move to next stage (INTERVIEW -> OFFER, or APPLIED -> SCREENING -> INTERVIEW)
    const stageMap: Record<string, "APPLIED" | "SCREENING" | "INTERVIEW" | "OFFER" | "HIRED" | "REJECTED"> = {
      APPLIED: "SCREENING",
      SCREENING: "INTERVIEW",
      INTERVIEW: "OFFER",
      OFFER: "HIRED",
      HIRED: "HIRED", // Already hired
      REJECTED: "REJECTED", // Cannot shortlist rejected
    };

    const updatable = applications.filter((app) => app.stage !== "REJECTED");

    const updated = await db.$transaction(async (tx) => {
      let count = 0;

      for (const app of updatable) {
        const newStage = stageMap[app.stage] || app.stage;
        if (newStage !== app.stage) {
          await tx.candidateJobApplication.update({
            where: { id: app.id },
            data: { stage: newStage },
          });

          await writeAuditLog(tx, {
            organizationId,
            actorId: session.user.id,
            action: "candidate.shortlist",
            entityType: "CandidateJobApplication",
            entityId: app.id,
            newValue: { stage: newStage },
            correlationId,
          });

          count++;
        }
      }

      return count;
    });

    return { ok: true, data: { count: updated } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function bulkRejectCandidates(input: unknown): Promise<
  ActionResult<{ count: number }>
> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_CREATE);

    const parsed = bulkRejectSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { candidateIds, jobId, reason } = parsed.data;
    const correlationId = randomUUID();

    // Verify job
    const job = await db.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      return { ok: false, error: "Job not found." };
    }

    // Re-query and validate
    const applications = await db.candidateJobApplication.findMany({
      where: {
        candidateId: { in: candidateIds },
        jobId,
        candidate: { organizationId },
        job: { organizationId },
      },
    });

    if (applications.length === 0) {
      return { ok: false, error: "No valid candidates found." };
    }

    const rejected = await db.$transaction(async (tx) => {
      let count = 0;

      for (const app of applications) {
        if (app.stage !== "REJECTED") {
          await tx.candidateJobApplication.update({
            where: { id: app.id },
            data: { stage: "REJECTED" },
          });

          await writeAuditLog(tx, {
            organizationId,
            actorId: session.user.id,
            action: "candidate.reject",
            entityType: "CandidateJobApplication",
            entityId: app.id,
            metadata: { reason },
            correlationId,
          });

          count++;
        }
      }

      return count;
    });

    return { ok: true, data: { count: rejected } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function bulkNextRound(input: unknown): Promise<
  ActionResult<{ count: number }>
> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_CREATE);

    const parsed = bulkNextRoundSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { candidateIds, jobId } = parsed.data;
    const correlationId = randomUUID();

    // Verify job
    const job = await db.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      return { ok: false, error: "Job not found." };
    }

    // Re-query and validate
    const applications = await db.candidateJobApplication.findMany({
      where: {
        candidateId: { in: candidateIds },
        jobId,
        candidate: { organizationId },
        job: { organizationId },
        stage: "INTERVIEW", // Only move from INTERVIEW to OFFER
      },
    });

    if (applications.length === 0) {
      return { ok: false, error: "No candidates in interview stage found." };
    }

    const moved = await db.$transaction(async (tx) => {
      let count = 0;

      for (const app of applications) {
        await tx.candidateJobApplication.update({
          where: { id: app.id },
          data: { stage: "OFFER" },
        });

        await writeAuditLog(tx, {
          organizationId,
          actorId: session.user.id,
          action: "candidate.move-next-round",
          entityType: "CandidateJobApplication",
          entityId: app.id,
          newValue: { stage: "OFFER" },
          correlationId,
        });

        count++;
      }

      return count;
    });

    return { ok: true, data: { count: moved } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function saveRecruiterNote(input: unknown): Promise<
  ActionResult<{ noteId: string }>
> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

    const parsed = recruiterNoteSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }
    const { candidateId, evaluationId, text } = parsed.data;
    const correlationId = randomUUID();

    // Verify candidate exists and belongs to org
    const candidate = await db.candidate.findFirst({
      where: { id: candidateId, organizationId },
    });

    if (!candidate) {
      return { ok: false, error: "Candidate not found." };
    }

    // If evaluationId provided, verify it belongs to an interview in this org
    if (evaluationId) {
      const evaluation = await db.evaluation.findFirst({
        where: {
          id: evaluationId,
          interview: { organizationId },
        },
      });

      if (!evaluation) {
        return { ok: false, error: "Evaluation not found." };
      }
    }

    const note = await db.recruiterNote.create({
      data: {
        authorId: session.user.id,
        candidateId,
        evaluationId: evaluationId || null,
        text,
      },
    });

    await writeAuditLog(db, {
      organizationId,
      actorId: session.user.id,
      action: "recruiter-note.create",
      entityType: "RecruiterNote",
      entityId: note.id,
      metadata: { candidateId, evaluationId },
      correlationId,
    });

    return { ok: true, data: { noteId: note.id } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function exportCandidatesCSV(input: unknown): Promise<
  ActionResult<{ csv: string }>
> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

    const parsed = z.object({ jobId: z.string().uuid(), candidateIds: z.array(z.string().uuid()).optional() }).safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid input." };
    }
    const { jobId, candidateIds } = parsed.data;

    // Verify job
    const job = await db.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      return { ok: false, error: "Job not found." };
    }

    // Get candidates to export
    const where: Record<string, unknown> = { jobId, job: { organizationId } };
    if (candidateIds?.length) {
      where.candidateId = { in: candidateIds };
    }

    const applications = await db.candidateJobApplication.findMany({
      where,
      include: {
        candidate: true,
        interviews: {
          include: { evaluation: { include: { humanDecisions: { take: 1 } } } },
          take: 1,
        },
      },
    });

    // Build CSV with formula-injection protection
    const headers = [
      "Candidate Name",
      "Email",
      "Job",
      "Stage",
      "Interview Type",
      "Interview Status",
      "Score",
      "Recommendation",
      "Decision",
      "Updated At",
    ];

    const rows = applications.map((app) => {
      const interview = app.interviews[0];
      const evaluation = interview?.evaluation;
      const decision = evaluation?.humanDecisions[0]?.decision;

      // Sanitize cells for CSV injection
      const sanitize = (val: string | null | undefined) => {
        if (!val) return "";
        const str = String(val);
        // Protect against formula injection
        if (str.match(/^[=+\-@]/)) {
          return `'${str}`;
        }
        return str;
      };

      return [
        sanitize(app.candidate.fullName),
        sanitize(app.candidate.email),
        sanitize(job.title),
        sanitize(app.stage),
        sanitize(interview?.type || ""),
        sanitize(interview?.status || ""),
        evaluation?.overallScore?.toString() || "",
        sanitize(evaluation?.aiRecommendation || ""),
        sanitize(decision || ""),
        sanitize(app.candidate.updatedAt.toISOString()),
      ];
    });

    // Create CSV
    const csv = [
      headers.map((h) => `"${h}"`).join(","),
      ...rows.map((r) => r.map((cell) => (typeof cell === "string" && cell.includes(",") ? `"${cell}"` : cell)).join(",")),
    ].join("\n");

    await writeAuditLog(db, {
      organizationId,
      actorId: session.user.id,
      action: "candidates.export-csv",
      entityType: "Job",
      entityId: jobId,
      metadata: { candidateCount: applications.length },
    });

    return { ok: true, data: { csv } };
  } catch (error) {
    return toActionError(error);
  }
}
