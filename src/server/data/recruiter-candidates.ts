import "server-only";

import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";

export type RecruiterCandidateRow = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  jobTitle: string;
  jobId: string;
  applicationStage: string;
  applicationId: string;
  interviewType: string | null;
  interviewStatus: string | null;
  scheduledAt: Date | null;
  completedAt: Date | null;
  interviewId: string | null;
  evaluationStatus: string | null;
  overallScore: number | null;
  aiRecommendation: string | null;
  humanReviewStatus: string | null;
  humanDecision: string | null;
  isOverride: boolean;
  recruiterNotesCount: number;
  updatedAt: Date;
};

export async function getRecruiterCandidatesForJob(jobId: string, options?: {
  skip?: number;
  take?: number;
  search?: string;
  filters?: {
    interviewStatus?: string[];
    evaluationStatus?: string[];
    recommendation?: string[];
    humanDecision?: string[];
    scoreMin?: number;
    scoreMax?: number;
  };
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}): Promise<{ candidates: RecruiterCandidateRow[]; total: number }> {
  const { organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

  // Verify job belongs to this organization
  const jobExists = await db.job.count({
    where: { id: jobId, organizationId },
  });

  if (!jobExists) {
    throw new Error("Job not found or does not belong to this organization");
  }

  const skip = options?.skip || 0;
  const take = options?.take || 50;
  const searchQuery = options?.search?.toLowerCase() || "";

  // Build where clause with filters
  const whereClause: Record<string, unknown> = {
    job: { id: jobId, organizationId },
  };

  if (searchQuery) {
    whereClause.OR = [
      { candidate: { fullName: { contains: searchQuery, mode: "insensitive" } } },
      { candidate: { email: { contains: searchQuery, mode: "insensitive" } } },
    ];
  }

  // Get applications with all related data
  const applications = await db.candidateJobApplication.findMany({
    where: whereClause,
    include: {
      candidate: { select: { id: true, fullName: true, email: true, phone: true, updatedAt: true } },
      job: { select: { id: true, title: true } },
      interviews: {
        where: { deletedAt: null },
        include: {
          evaluation: {
            select: {
              overallScore: true,
              aiRecommendation: true,
              humanReviewStatus: true,
              humanDecisions: { select: { decision: true, isOverride: true }, take: 1 },
              recruiterNotes: { select: { id: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy:
      options?.sortBy === "name"
        ? { candidate: { fullName: options?.sortOrder === "desc" ? "desc" : "asc" } }
        : options?.sortBy === "score"
          ? { interviews: { _count: options?.sortOrder === "desc" ? "desc" : "asc" } }
          : { updatedAt: options?.sortOrder === "desc" ? "desc" : "asc" },
    skip,
    take,
  });

  // Transform to recruiter view
  const candidates = applications
    .map((app) => {
      const latestInterview = app.interviews[0];
      const evaluation = latestInterview?.evaluation;

      return {
        id: app.candidate.id,
        fullName: app.candidate.fullName,
        email: app.candidate.email,
        phone: app.candidate.phone,
        jobTitle: app.job.title,
        jobId: app.job.id,
        applicationStage: app.stage,
        applicationId: app.id,
        interviewType: latestInterview?.type || null,
        interviewStatus: latestInterview?.status || null,
        scheduledAt: latestInterview?.scheduledAt || null,
        completedAt: latestInterview?.status === "COMPLETED" ? latestInterview.updatedAt : null,
        interviewId: latestInterview?.id || null,
        evaluationStatus: evaluation?.humanReviewStatus || null,
        overallScore: evaluation?.overallScore || null,
        aiRecommendation: evaluation?.aiRecommendation || null,
        humanReviewStatus: evaluation?.humanReviewStatus || null,
        humanDecision: evaluation?.humanDecisions[0]?.decision || null,
        isOverride: evaluation?.humanDecisions[0]?.isOverride || false,
        recruiterNotesCount: evaluation?.recruiterNotes?.length || 0,
        updatedAt: app.candidate.updatedAt,
      };
    })
    .filter((candidate) => {
      // Apply additional filters
      if (options?.filters?.interviewStatus) {
        if (!options.filters.interviewStatus.includes(candidate.interviewStatus || "")) return false;
      }
      if (options?.filters?.evaluationStatus) {
        if (!options.filters.evaluationStatus.includes(candidate.evaluationStatus || "")) return false;
      }
      if (options?.filters?.recommendation) {
        if (!options.filters.recommendation.includes(candidate.aiRecommendation || "")) return false;
      }
      if (options?.filters?.humanDecision) {
        if (!options.filters.humanDecision.includes(candidate.humanDecision || "")) return false;
      }
      if (options?.filters?.scoreMin !== undefined && candidate.overallScore !== null) {
        if (candidate.overallScore < options.filters.scoreMin) return false;
      }
      if (options?.filters?.scoreMax !== undefined && candidate.overallScore !== null) {
        if (candidate.overallScore > options.filters.scoreMax) return false;
      }
      return true;
    });

  const total = await db.candidateJobApplication.count({
    where: whereClause,
  });

  return { candidates, total };
}

export async function getCandidateDetailsForRecruiter(candidateId: string, jobId: string) {
  const { organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

  // Verify access: candidate belongs to org AND application exists for job
  const application = await db.candidateJobApplication.findFirst({
    where: {
      candidateId,
      jobId,
      candidate: { organizationId },
      job: { organizationId },
    },
    include: {
      candidate: true,
      job: true,
      interviews: {
        orderBy: { createdAt: "desc" },
        include: {
          evaluation: {
            include: {
              competencyScores: true,
              humanDecisions: { include: { reviewer: { select: { name: true, email: true } } } },
              recruiterNotes: { include: { author: { select: { name: true } } } },
            },
          },
          template: { include: { questions: { orderBy: { order: "asc" } } } },
          sessions: {
            where: { status: "COMPLETED" },
            include: { InterviewResponse: { include: { question: true } } },
            take: 1,
          },
        },
        take: 1,
      },
    },
  });

  if (!application) {
    throw new Error("Candidate or application not found");
  }

  return application;
}

export async function rankCandidatesForJob(jobId: string) {
  const { organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

  // Verify job
  const job = await db.job.findFirst({
    where: { id: jobId, organizationId },
  });

  if (!job) {
    throw new Error("Job not found");
  }

  // Get all applications with evaluations for this job
  const applications = await db.candidateJobApplication.findMany({
    where: {
      jobId,
      job: { organizationId },
    },
    include: {
      candidate: { select: { fullName: true } },
      interviews: {
        orderBy: { createdAt: "desc" },
        include: {
          evaluation: {
            select: {
              overallScore: true,
              aiRecommendation: true,
              humanReviewStatus: true,
              humanDecisions: { select: { decision: true }, take: 1 },
            },
          },
        },
        take: 1,
      },
    },
  });

  // Categorize and rank
  const evaluated: (typeof applications[0] & { score: number })[] = [];
  const pending: typeof applications = [];
  const incomplete: typeof applications = [];

  for (const app of applications) {
    const interview = app.interviews[0];
    if (!interview) {
      incomplete.push(app);
    } else if (!interview.evaluation) {
      pending.push(app);
    } else if (interview.evaluation.overallScore !== null) {
      evaluated.push({ ...app, score: interview.evaluation.overallScore });
    } else {
      pending.push(app);
    }
  }

  // Sort evaluated by score (descending)
  evaluated.sort((a, b) => b.score - a.score);

  // Group by score for ties
  const ranked: Array<{ rank: number; candidate: typeof applications[0]["candidate"]; score: number }> = evaluated.map((app, index) => ({
    rank: index + 1,
    candidate: app.candidate,
    score: app.score,
  }));

  return {
    evaluated: ranked,
    pending,
    incomplete,
  };
}
