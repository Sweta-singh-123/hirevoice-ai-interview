"use server";

import { randomUUID } from "crypto";
import { db } from "@/server/db";
import { writeAuditLog } from "@/server/audit";
import { evaluateInterview } from "@/server/evaluation/service";
import type { ActionResult } from "@/server/action-result";
import { toActionError } from "@/server/action-result";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { RecordNotFoundError } from "@/server/org-scope";
import {
  notifyEvaluationCompleted,
  notifyEvaluationFailed,
} from "@/server/notifications/notification-helpers";

export async function queueInterviewEvaluation(
  interviewId: string,
): Promise<ActionResult<{ evaluationId: string }>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let interview = null as any;
  try {
    // Load complete interview data
    interview = await db.interview.findUnique({
      where: { id: interviewId },
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
          },
        },
        template: {
          include: {
            questions: {
              orderBy: { order: "asc" },
            },
          },
        },
        sessions: {
          where: { status: "COMPLETED" },
          include: {
            InterviewResponse: {
              orderBy: { questionOrder: "asc" },
              include: {
                question: true,
              },
            },
          },
          orderBy: { endedAt: "desc" },
          take: 1,
        },
      },
    });

    if (!interview) {
      throw new RecordNotFoundError("interview");
    }

    // Validation: only completed interviews can be evaluated
    if (interview.status !== "COMPLETED") {
      return {
        ok: false,
        error: "Interview must be completed before evaluation.",
      };
    }

    // Check if evaluation already exists
    const existingEvaluation = await db.evaluation.findUnique({
      where: { interviewId },
    });

    if (existingEvaluation) {
      return {
        ok: false,
        error: "An evaluation already exists for this interview.",
      };
    }

    const session = interview.sessions[0];
    if (!session) {
      return {
        ok: false,
        error: "No completed interview session found.",
      };
    }

    // Build evaluation input
    const evaluationInput = {
      interviewId,
      candidateId: interview.application.candidateId,
      jobId: interview.application.jobId,
      jobTitle: interview.application.job.title,
      jobDescription: interview.application.job.description,
      candidateName: interview.application.candidate.fullName,
      templateName: interview.template?.name ?? "Default Template",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      questions: (interview.template?.questions ?? []).map((q: any) => ({
        order: q.order,
        prompt: q.prompt,
        competencyTag: q.competencyTag,
      })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      answers: session.InterviewResponse.map((r: any) => ({
        questionOrder: r.questionOrder,
        questionPrompt: r.question.prompt,
        answerText: r.answerText,
        inputMode: r.inputMode,
        submittedAt: r.submittedAt ?? undefined,
      })),
      interviewDurationSeconds: session.endedAt && session.startedAt
        ? Math.round((session.endedAt.getTime() - session.startedAt.getTime()) / 1000)
        : undefined,
      completedAt: session.endedAt ?? undefined,
    };

    // Call evaluation service
    const evaluationOutput = await evaluateInterview(evaluationInput);

    // Create evaluation record in database
    const evaluationId = randomUUID();
    const correlationId = randomUUID();

    const evaluation = await db.evaluation.create({
      data: {
        id: evaluationId,
        interviewId,
        completionStatus: "COMPLETED",
        aiRecommendation: evaluationOutput.recommendation,
        humanReviewStatus: "PENDING_REVIEW",
        overallScore: evaluationOutput.overallScore,
        strengths: evaluationOutput.strengths,
        clarificationAreas: evaluationOutput.clarificationAreas,
        missingEvidence: evaluationOutput.missingEvidence,
        competencyScores: {
          create: evaluationOutput.competencies.map((comp) => ({
            id: randomUUID(),
            name: comp.name,
            score: comp.score,
            evidence: comp.evidence,
          })),
        },
      },
    });

    // Audit log
    await writeAuditLog(db, {
      organizationId: interview.organizationId,
      actorLabel: "System (AI Evaluation)",
      action: "evaluation.created",
      entityType: "Evaluation",
      entityId: evaluationId,
      metadata: {
        overallScore: evaluationOutput.overallScore,
        recommendation: evaluationOutput.recommendation,
      },
      correlationId,
    });

    // Notify recruiter of evaluation completion (fire-and-forget)
    try {
      if (interview.interviewerId) {
        await notifyEvaluationCompleted(
          interview.organizationId,
          interview.interviewerId,
          interview.id,
          interview.application.candidate.fullName,
        );
      }
    } catch (notifError) {
      console.error("[Evaluation] Failed to send completion notification:", notifError);
    }

    return { ok: true, data: { evaluationId: evaluation.id } };
  } catch (error) {
    // Notify recruiter of evaluation failure if we have an interviewer
    if (interview?.interviewerId) {
      try {
        await notifyEvaluationFailed(
          interview.organizationId,
          interview.interviewerId,
          interview.id,
          interview.application.candidate.fullName,
          error instanceof Error ? error.message : "Unknown error",
        );
      } catch (notifError) {
        console.error("[Evaluation] Failed to send failure notification:", notifError);
      }
    }

    return toActionError(error);
  }
}

export async function retryInterviewEvaluation(
  evaluationId: string,
): Promise<ActionResult<{ evaluationId: string }>> {
  try {
    const { session: userSession, organizationId } = await requireOrgSession(
      PERMISSIONS.DECISION_SAVE,
    );

    // Load evaluation and verify ownership
    const evaluation = await db.evaluation.findFirst({
      where: {
        id: evaluationId,
        interview: { organizationId },
      },
      include: {
        interview: {
          include: {
            application: {
              include: {
                candidate: true,
                job: true,
              },
            },
            template: {
              include: {
                questions: {
                  orderBy: { order: "asc" },
                },
              },
            },
            sessions: {
              where: { status: "COMPLETED" },
              include: {
                InterviewResponse: {
                  orderBy: { questionOrder: "asc" },
                  include: {
                    question: true,
                  },
                },
              },
              orderBy: { endedAt: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    if (!evaluation) {
      throw new RecordNotFoundError("evaluation");
    }

    const interview = evaluation.interview;
    const interviewSession = interview.sessions[0];

    if (!interviewSession) {
      return {
        ok: false,
        error: "No completed interview session found.",
      };
    }

    // Build evaluation input
    const evaluationInput = {
      interviewId: interview.id,
      candidateId: interview.application.candidateId,
      jobId: interview.application.jobId,
      jobTitle: interview.application.job.title,
      jobDescription: interview.application.job.description,
      candidateName: interview.application.candidate.fullName,
      templateName: interview.template?.name ?? "Default Template",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      questions: (interview.template?.questions ?? []).map((q: any) => ({
        order: q.order,
        prompt: q.prompt,
        competencyTag: q.competencyTag,
      })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      answers: interviewSession.InterviewResponse.map((r: any) => ({
        questionOrder: r.questionOrder,
        questionPrompt: r.question.prompt,
        answerText: r.answerText,
        inputMode: r.inputMode,
        submittedAt: r.submittedAt ?? undefined,
      })),
      interviewDurationSeconds: interviewSession.endedAt && interviewSession.startedAt
        ? Math.round(
            (interviewSession.endedAt.getTime() - interviewSession.startedAt.getTime()) / 1000,
          )
        : undefined,
      completedAt: interviewSession.endedAt ?? undefined,
    };

    // Call evaluation service
    const evaluationOutput = await evaluateInterview(evaluationInput);

    const correlationId = randomUUID();

    // Update evaluation record
    await db.evaluation.update({
      where: { id: evaluationId },
      data: {
        completionStatus: "COMPLETED",
        aiRecommendation: evaluationOutput.recommendation,
        overallScore: evaluationOutput.overallScore,
        strengths: evaluationOutput.strengths,
        clarificationAreas: evaluationOutput.clarificationAreas,
        missingEvidence: evaluationOutput.missingEvidence,
        competencyScores: {
          deleteMany: {},
          create: evaluationOutput.competencies.map((comp) => ({
            id: randomUUID(),
            name: comp.name,
            score: comp.score,
            evidence: comp.evidence,
          })),
        },
      },
    });

    // Audit log
    await writeAuditLog(db, {
      organizationId,
      actorId: userSession.user.id,
      action: "evaluation.retry",
      entityType: "Evaluation",
      entityId: evaluationId,
      metadata: {
        overallScore: evaluationOutput.overallScore,
        recommendation: evaluationOutput.recommendation,
        retriedBy: userSession.user.email,
      },
      correlationId,
    });

    // Notify recruiter of evaluation completion (fire-and-forget)
    try {
      if (evaluation.interview.interviewerId) {
        await notifyEvaluationCompleted(
          organizationId,
          evaluation.interview.interviewerId,
          evaluation.interview.id,
          evaluation.interview.application.candidate.fullName,
        );
      }
    } catch (notifError) {
      console.error("[Evaluation] Failed to send completion notification:", notifError);
    }

    return { ok: true, data: { evaluationId } };
  } catch (error) {
    // Notify recruiter of evaluation retry failure (fire-and-forget)
    const evaluation = await db.evaluation.findFirst({
      where: { id: evaluationId },
      include: { interview: { include: { application: { include: { candidate: true } } } } },
    }).catch(() => null);

    if (evaluation?.interview?.interviewerId) {
      try {
        await notifyEvaluationFailed(
          evaluation.interview.organizationId,
          evaluation.interview.interviewerId,
          evaluation.interview.id,
          evaluation.interview.application.candidate.fullName,
          error instanceof Error ? error.message : "Unknown error",
        );
      } catch (notifError) {
        console.error("[Evaluation] Failed to send retry failure notification:", notifError);
      }
    }

    return toActionError(error);
  }
}
