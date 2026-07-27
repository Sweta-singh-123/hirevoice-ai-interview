import "server-only";

import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";

export type DashboardStatistics = {
  totalCandidates: number;
  interviewsScheduled: number;
  interviewsCompleted: number;
  pendingEvaluations: number;
  averageScore: number;
  recommendedCount: number;
  shortlistedCount: number;
  rejectedCount: number;
};

export async function getDashboardStatistics(jobId?: string): Promise<DashboardStatistics> {
  const { organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

  const baseWhere: Record<string, unknown> = {
    job: { organizationId },
  };

  if (jobId) {
    baseWhere.jobId = jobId;
  }

  // Total candidates
  const totalCandidates = await db.candidateJobApplication.count({
    where: baseWhere,
  });

  // Interviews scheduled
  const interviewsScheduled = await db.interview.count({
    where: {
      applicationId: { in: (await db.candidateJobApplication.findMany({
        where: baseWhere,
        select: { id: true },
      })).map((a) => a.id) },
      status: { in: ["SCHEDULED", "IN_PROGRESS"] },
      organizationId,
    },
  });

  // Interviews completed
  const interviewsCompleted = await db.interview.count({
    where: {
      applicationId: { in: (await db.candidateJobApplication.findMany({
        where: baseWhere,
        select: { id: true },
      })).map((a) => a.id) },
      status: "COMPLETED",
      organizationId,
    },
  });

  // Pending evaluations (completed interviews without evaluation)
  const completedInterviews = await db.interview.findMany({
    where: {
      applicationId: { in: (await db.candidateJobApplication.findMany({
        where: baseWhere,
        select: { id: true },
      })).map((a) => a.id) },
      status: "COMPLETED",
      organizationId,
    },
    select: { id: true },
  });

  const interviewsWithEval = await db.evaluation.count({
    where: { interviewId: { in: completedInterviews.map((i) => i.id) } },
  });

  const pendingEvaluations = completedInterviews.length - interviewsWithEval;

  // Average score
  const scores = await db.evaluation.findMany({
    where: {
      interview: {
        applicationId: { in: (await db.candidateJobApplication.findMany({
          where: baseWhere,
          select: { id: true },
        })).map((a) => a.id) },
        organizationId,
      },
    },
    select: { overallScore: true },
  });

  const validScores = scores.filter((s) => s.overallScore !== null).map((s) => s.overallScore as number);
  const averageScore = validScores.length > 0 ? validScores.reduce((a, b) => a + b, 0) / validScores.length : 0;

  // Recommended (STRONG_HIRE or HIRE)
  const recommendedApps = await db.candidateJobApplication.findMany({
    where: baseWhere,
    include: {
      interviews: {
        include: { evaluation: { include: { humanDecisions: true } } },
        take: 1,
      },
    },
  });

  const recommendedCount = recommendedApps.filter((app) => {
    const evaluation = app.interviews[0]?.evaluation;
    if (!evaluation) return false;
    const decision = evaluation.humanDecisions[0]?.decision;
    return (decision as string) === "STRONG_HIRE" || (decision as string) === "HIRE";
  }).length;

  // Shortlisted (stage >= INTERVIEW or decision = HIRE/STRONG_HIRE)
  const shortlistedCount = recommendedApps.filter((app) => {
    return app.stage === "INTERVIEW" || app.stage === "OFFER" || app.stage === "HIRED";
  }).length;

  // Rejected (stage = REJECTED or decision = REJECT/STRONG_REJECT)
  const rejectedCount = recommendedApps.filter((app) => {
    if (app.stage === "REJECTED") return true;
    const evaluation = app.interviews[0]?.evaluation;
    if (!evaluation) return false;
    const decision = evaluation.humanDecisions[0]?.decision;
    return (decision as string) === "REJECT" || (decision as string) === "STRONG_REJECT";
  }).length;

  return {
    totalCandidates,
    interviewsScheduled,
    interviewsCompleted,
    pendingEvaluations,
    averageScore: Math.round(averageScore * 10) / 10, // Round to 1 decimal
    recommendedCount,
    shortlistedCount,
    rejectedCount,
  };
}
