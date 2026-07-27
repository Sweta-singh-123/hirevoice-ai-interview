import "server-only";
import { db } from "@/server/db";
import { isDatabaseConfigured, isMockFallbackAllowed, ProductionConfigurationError } from "@/server/env";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { getReportByInterviewId } from "@/lib/mock-reports";
import type { InterviewReport } from "@/lib/mock-reports";

export interface EvaluationDetail {
  id: string;
  interviewId: string;
  candidateId: string;
  jobId: string;
  candidateName: string;
  jobTitle: string;
  completionStatus: "COMPLETED" | "INCOMPLETE";
  overallScore: number | null;
  aiRecommendation: string;
  humanReviewStatus: "PENDING_REVIEW" | "IN_REVIEW" | "REVIEWED";
  strengths: string[];
  clarificationAreas: string[];
  missingEvidence: string[];
  competencies: Array<{
    name: string;
    score: number | null;
    evidence: string[];
  }>;
  interview: {
    status: string;
    scheduledAt: Date | null;
    completedAt: Date | null;
  };
  questions: Array<{
    order: number;
    prompt: string;
  }>;
  answers: Array<{
    questionOrder: number;
    answerText: string | null;
    inputMode: string;
    submittedAt: Date | null;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export async function getEvaluationForInterview(
  interviewId: string,
): Promise<EvaluationDetail | null> {
  if (!isDatabaseConfigured()) {
    if (isMockFallbackAllowed()) {
      const mockReport = getReportByInterviewId(interviewId);
      if (!mockReport) return null;

      // Convert mock report to evaluation detail
      return convertMockReportToEvaluation(mockReport);
    }
    throw new ProductionConfigurationError("Database is not configured.");
  }

  const { organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_VIEW);

  const evaluation = await db.evaluation.findFirst({
    where: {
      interviewId,
      interview: { organizationId },
    },
    include: {
      interview: {
        include: {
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
              },
            },
            orderBy: { endedAt: "desc" },
            take: 1,
          },
          application: {
            include: {
              candidate: true,
              job: true,
            },
          },
        },
      },
      competencyScores: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!evaluation) {
    return null;
  }

  const interview = evaluation.interview;
  const session = interview.sessions[0];

  return {
    id: evaluation.id,
    interviewId: evaluation.interviewId,
    candidateId: interview.application.candidateId,
    jobId: interview.application.jobId,
    candidateName: interview.application.candidate.fullName,
    jobTitle: interview.application.job.title,
    completionStatus: evaluation.completionStatus === "COMPLETED" ? "COMPLETED" : "INCOMPLETE",
    overallScore: evaluation.overallScore,
    aiRecommendation: evaluation.aiRecommendation,
    humanReviewStatus: evaluation.humanReviewStatus,
    strengths: evaluation.strengths,
    clarificationAreas: evaluation.clarificationAreas,
    missingEvidence: evaluation.missingEvidence,
    competencies: evaluation.competencyScores.map((cs) => ({
      name: cs.name,
      score: cs.score,
      evidence: cs.evidence,
    })),
    interview: {
      status: interview.status,
      scheduledAt: interview.scheduledAt,
      completedAt: session?.endedAt ?? null,
    },
    questions:
      interview.template?.questions.map((q) => ({
        order: q.order,
        prompt: q.prompt,
      })) ?? [],
    answers:
      session?.InterviewResponse.map((r) => ({
        questionOrder: r.questionOrder,
        answerText: r.answerText,
        inputMode: r.inputMode,
        submittedAt: r.submittedAt,
      })) ?? [],
    createdAt: evaluation.createdAt,
    updatedAt: evaluation.updatedAt,
  };
}

export async function getEvaluationsForOrganization(): Promise<EvaluationDetail[]> {
  if (!isDatabaseConfigured()) {
    if (isMockFallbackAllowed()) {
      // Return empty array for mock since we don't have a full list
      return [];
    }
    throw new ProductionConfigurationError("Database is not configured.");
  }

  const { organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_VIEW);

  const evaluations = await db.evaluation.findMany({
    where: {
      interview: { organizationId },
    },
    include: {
      interview: {
        include: {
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
              },
            },
            orderBy: { endedAt: "desc" },
            take: 1,
          },
          application: {
            include: {
              candidate: true,
              job: true,
            },
          },
        },
      },
      competencyScores: {
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return evaluations.map((evaluation) => {
    const interview = evaluation.interview;
    const session = interview.sessions[0];

    return {
      id: evaluation.id,
      interviewId: evaluation.interviewId,
      candidateId: interview.application.candidateId,
      jobId: interview.application.jobId,
      candidateName: interview.application.candidate.fullName,
      jobTitle: interview.application.job.title,
      completionStatus:
        evaluation.completionStatus === "COMPLETED" ? "COMPLETED" : "INCOMPLETE",
      overallScore: evaluation.overallScore,
      aiRecommendation: evaluation.aiRecommendation,
      humanReviewStatus: evaluation.humanReviewStatus,
      strengths: evaluation.strengths,
      clarificationAreas: evaluation.clarificationAreas,
      missingEvidence: evaluation.missingEvidence,
      competencies: evaluation.competencyScores.map((cs) => ({
        name: cs.name,
        score: cs.score,
        evidence: cs.evidence,
      })),
      interview: {
        status: interview.status,
        scheduledAt: interview.scheduledAt,
        completedAt: session?.endedAt ?? null,
      },
      questions:
        interview.template?.questions.map((q) => ({
          order: q.order,
          prompt: q.prompt,
        })) ?? [],
      answers:
        session?.InterviewResponse.map((r) => ({
          questionOrder: r.questionOrder,
          answerText: r.answerText,
          inputMode: r.inputMode,
          submittedAt: r.submittedAt,
        })) ?? [],
      createdAt: evaluation.createdAt,
      updatedAt: evaluation.updatedAt,
    };
  });
}

function convertMockReportToEvaluation(mockReport: InterviewReport): EvaluationDetail {
  return {
    id: mockReport.id,
    interviewId: mockReport.interviewId,
    candidateId: mockReport.candidateId,
    jobId: mockReport.jobId,
    candidateName: "", // Not in mock report
    jobTitle: "", // Not in mock report
    completionStatus: mockReport.completionStatus === "Completed" ? "COMPLETED" : "INCOMPLETE",
    overallScore: mockReport.overallScore,
    aiRecommendation: mockReport.aiRecommendation,
    humanReviewStatus: mockReport.humanReviewStatus as
      | "PENDING_REVIEW"
      | "IN_REVIEW"
      | "REVIEWED",
    strengths: mockReport.strengths,
    clarificationAreas: mockReport.clarificationAreas,
    missingEvidence: mockReport.missingEvidence,
    competencies: mockReport.competencies,
    interview: {
      status: mockReport.completionStatus,
      scheduledAt: null,
      completedAt: new Date(mockReport.completionDate),
    },
    questions: mockReport.questionsAndAnswers.map((qa, i) => ({
      order: i + 1,
      prompt: qa.question,
    })),
    answers: mockReport.questionsAndAnswers.map((qa, i) => ({
      questionOrder: i + 1,
      answerText: qa.answer,
      inputMode: "TYPED",
      submittedAt: null,
    })),
    createdAt: new Date(mockReport.completionDate),
    updatedAt: new Date(mockReport.completionDate),
  };
}
