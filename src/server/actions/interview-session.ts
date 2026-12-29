"use server";

import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { db } from "@/server/db";
import { toActionError, type ActionResult } from "@/server/action-result";
import { writeAuditLog } from "@/server/audit";
import { CANDIDATE_SESSION_COOKIE, verifyInterviewSessionToken } from "@/server/candidate-session";
import { saveInterviewAnswerSchema } from "@/server/validation/interview";
import {
  notifyCandidateStartedInterview,
  notifyCandidateCompletedInterview,
} from "@/server/notifications/notification-helpers";

type SessionStartResult = {
  sessionId: string;
  currentQuestionOrder: number;
  answeredQuestions: Array<{ questionId: string; questionOrder: number; answerText: string | null }>;
};

export async function startInterviewSession(
  interviewId: string,
): Promise<ActionResult<SessionStartResult>> {
  try {
    // Validate candidate session token
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;
    if (!verifyInterviewSessionToken(sessionToken, interviewId)) {
      return { ok: false, error: "Your session has expired. Please verify again." };
    }

    const interview = await db.interview.findUnique({
      where: { id: interviewId },
      include: {
        application: { include: { candidate: true, job: true } },
        template: { include: { questions: { orderBy: { order: "asc" } } } },
        sessions: { where: { status: "ACTIVE" } },
      },
    });

    if (!interview) {
      return { ok: false, error: "Interview not found." };
    }

    // Validate device check completed
    if (!interview.deviceCheckCompletedAt) {
      return { ok: false, error: "Device check must be completed first." };
    }

    // Validate interview state
    if (interview.status === "CANCELLED" || interview.status === "EXPIRED") {
      return { ok: false, error: "This interview is no longer available." };
    }
    if (interview.status === "COMPLETED") {
      return { ok: false, error: "This interview has already been completed." };
    }

    // Check for existing active session (resume case)
    let session = interview.sessions[0];
    const isNew = !session;

    if (isNew) {
      // Create new session
      const sessionId = randomUUID();
      session = await db.interviewSession.create({
        data: {
          id: sessionId,
          interviewId,
          candidateId: interview.application.candidateId,
          status: "ACTIVE",
          updatedAt: new Date(),
        },
      });

      // Update interview status to IN_PROGRESS only on actual start
      await db.interview.update({
        where: { id: interviewId },
        data: { status: "IN_PROGRESS" },
      });

      // Notify recruiter that interview started (fire-and-forget)
      try {
        if (interview.interviewerId) {
          await notifyCandidateStartedInterview(
            interview.organizationId,
            interview.interviewerId,
            interviewId,
            interview.application.candidate.fullName,
            interview.application.job.title,
          );
        }
      } catch (notifError) {
        console.error("[Interview] Failed to send start notification:", notifError);
      }

      await writeAuditLog(db, {
        organizationId: interview.organizationId,
        actorLabel: "Candidate (unauthenticated)",
        action: "interview.session.start",
        entityType: "InterviewSession",
        entityId: session.id,
        metadata: { interviewId },
      });
    }

    // Load already-answered questions to support resume
    const answeredResponses = await db.interviewResponse.findMany({
      where: {
        sessionId: session.id,
        status: "SUBMITTED",
      },
      select: {
        questionId: true,
        questionOrder: true,
        answerText: true,
      },
      orderBy: { questionOrder: "asc" },
    });

    // Determine current question order (next unanswered)
    const answeredOrders = new Set(answeredResponses.map((r) => r.questionOrder));
    const currentQuestionOrder = interview.template?.questions
      ? interview.template.questions.findIndex((q) => !answeredOrders.has(q.order))
      : 0;

    return {
      ok: true,
      data: {
        sessionId: session.id,
        currentQuestionOrder: currentQuestionOrder >= 0 ? currentQuestionOrder : interview.template?.questions?.length ?? 0,
        answeredQuestions: answeredResponses,
      },
    };
  } catch (error) {
    return toActionError(error);
  }
}

export async function saveInterviewAnswer(
  input: unknown,
): Promise<ActionResult<{ answerId: string; isComplete: boolean }>> {
  try {
    const parsed = saveInterviewAnswerSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid answer data." };
    }

    const data = parsed.data;

    // Validate candidate session token
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;
    if (!verifyInterviewSessionToken(sessionToken, data.interviewId)) {
      return { ok: false, error: "Your session has expired. Please verify again." };
    }

    const session = await db.interviewSession.findUnique({
      where: { id: data.sessionId },
      include: {
        interview: { include: { template: { include: { questions: { orderBy: { order: "asc" } } } } } },
      },
    });

    if (!session) {
      return { ok: false, error: "Interview session not found." };
    }

    // Validate interview is IN_PROGRESS
    if (session.interview.status !== "IN_PROGRESS") {
      return {
        ok: false,
        error: session.interview.status === "COMPLETED"
          ? "This interview has already been completed."
          : "This interview is not in progress.",
      };
    }

    // Validate question exists and belongs to the interview
    const question = await db.interviewQuestion.findUnique({
      where: { id: data.questionId },
    });

    if (!question || question.templateId !== session.interview.templateId) {
      return { ok: false, error: "Question not found or doesn't belong to this interview." };
    }

    // Validate that the submitted question is the current question
    const answeredCount = await db.interviewResponse.count({
      where: {
        sessionId: data.sessionId,
        status: "SUBMITTED",
      },
    });

    // The current question order should match the number of already-answered questions
    if (data.questionOrder !== answeredCount) {
      return { ok: false, error: "Invalid question order. Please refresh and try again." };
    }

    // Save the answer (upsert handles retries/refreshes)
    const response = await db.interviewResponse.upsert({
      where: {
        sessionId_questionId: {
          sessionId: data.sessionId,
          questionId: data.questionId,
        },
      },
      create: {
        id: randomUUID(),
        interviewId: session.interviewId,
        sessionId: data.sessionId,
        candidateId: session.candidateId,
        questionId: data.questionId,
        questionOrder: data.questionOrder,
        answerText: data.answerText,
        startedAt: data.startedAt,
        submittedAt: data.submittedAt,
        durationSeconds: data.durationSeconds,
        inputMode: data.inputMode ?? "TYPED",
        status: "SUBMITTED",
      },
      update: {
        answerText: data.answerText,
        submittedAt: data.submittedAt,
        durationSeconds: data.durationSeconds,
        inputMode: data.inputMode ?? "TYPED",
        status: "SUBMITTED",
      },
    });

    await writeAuditLog(db, {
      organizationId: session.interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "interview.answer.save",
      entityType: "InterviewResponse",
      entityId: response.id,
      metadata: { questionOrder: data.questionOrder, inputMode: data.inputMode },
    });

    // Check if interview is complete (all questions answered)
    const totalQuestions = session.interview.template?.questions?.length ?? 0;
    const answeredAfter = answeredCount + 1; // the order check above guarantees this is a new answer
    const isComplete = answeredAfter >= totalQuestions && totalQuestions > 0;

    return { ok: true, data: { answerId: response.id, isComplete } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function endInterviewSession(
  interviewId: string,
  sessionId: string,
): Promise<ActionResult<void>> {
  try {
    // Validate candidate session token
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;
    if (!verifyInterviewSessionToken(sessionToken, interviewId)) {
      return { ok: false, error: "Your session has expired. Please verify again." };
    }

    const session = await db.interviewSession.findUnique({
      where: { id: sessionId },
      include: {
        interview: {
          include: {
            template: { include: { questions: true } },
            application: { include: { candidate: true, job: true } },
          },
        },
      },
    });

    if (!session) {
      return { ok: false, error: "Interview session not found." };
    }

    if (session.interviewId !== interviewId) {
      return { ok: false, error: "Session does not match interview." };
    }

    if (session.status !== "ACTIVE") {
      return { ok: false, error: "Session is not active." };
    }

    // Verify all questions have been answered
    const totalQuestions = session.interview.template?.questions?.length ?? 0;
    const answeredCount = await db.interviewResponse.count({
      where: {
        sessionId,
        status: "SUBMITTED",
      },
    });

    if (answeredCount < totalQuestions && totalQuestions > 0) {
      return { ok: false, error: "Not all questions have been answered yet." };
    }

    // Mark session and interview as completed
    await db.interviewSession.update({
      where: { id: sessionId },
      data: { status: "COMPLETED", endedAt: new Date() },
    });

    await db.interview.update({
      where: { id: interviewId },
      data: { status: "COMPLETED" },
    });

    // Notify recruiter that interview was completed (fire-and-forget)
    try {
      if (session.interview.interviewerId) {
        await notifyCandidateCompletedInterview(
          session.interview.organizationId,
          session.interview.interviewerId,
          interviewId,
          session.interview.application.candidate.fullName,
          session.interview.application.job.title,
        );
      }
    } catch (notifError) {
      console.error("[Interview] Failed to send completion notification:", notifError);
    }

    // Mark UID as used
    await db.interviewUID.updateMany({
      where: { interviewId },
      data: { usageStatus: "USED" },
    });

    await writeAuditLog(db, {
      organizationId: session.interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "interview.session.complete",
      entityType: "InterviewSession",
      entityId: sessionId,
      metadata: { totalQuestions, answeredCount },
    });

    // Queue evaluation asynchronously (fire-and-forget)
    // Note: In production, this should use a durable queue (e.g., Vercel Queues)
    // For now, we trigger synchronously but handle errors gracefully
    queueInterviewEvaluationAsync(interviewId).catch((err) => {
      console.error("[interview-session] Failed to queue evaluation:", err);
      // Non-blocking failure — interview completion succeeds even if evaluation queuing fails
    });

    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

// Fire-and-forget async evaluation trigger
async function queueInterviewEvaluationAsync(interviewId: string): Promise<void> {
  const { queueInterviewEvaluation } = await import("./evaluation");
  await queueInterviewEvaluation(interviewId);
}
