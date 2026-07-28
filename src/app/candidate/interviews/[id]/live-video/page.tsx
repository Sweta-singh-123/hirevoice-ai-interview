import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/server/db";
import { requireCandidateSession } from "@/server/candidate-guard-auth";
import { LiveVideoPage } from "@/components/live-video/live-video-page";

export const metadata: Metadata = {
  title: "Live Interview | Enfec",
};

interface Params {
  id: string;
}

export default async function LiveVideoInterviewPage({ params }: { params: Promise<Params> }) {
  const { id: interviewId } = await params;

  // Verify candidate is authenticated
  const { candidateId, organizationId } = await requireCandidateSession();

  // Get interview details with organization isolation
  const interview = await db.interview.findFirst({
    where: {
      id: interviewId,
      type: "LIVE_VIDEO",
      organizationId,
      application: { candidateId },
    },
    include: {
      application: { include: { candidate: true, job: true } },
      interviewer: true,
      liveVideoRoom: true,
    },
  });

  if (!interview) {
    notFound();
  }

  // Verify interview is in joinable state
  if (!["SCHEDULED", "IN_PROGRESS"].includes(interview.status)) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
        <div className="max-w-md text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Interview Not Available</h1>
          <p className="text-slate-400 mb-6">
            This interview is no longer available to join.
            {interview.status === "CANCELLED" && " It has been cancelled."}
            {interview.status === "COMPLETED" && " It has been completed."}
          </p>
          <a
            href="/candidate/interviews"
            className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Interviews
          </a>
        </div>
      </div>
    );
  }

  const recruiterName = interview.interviewer?.name || "Your Recruiter";
  const jobTitle = interview.application.job.title;
  const scheduledTime = interview.scheduledAt
    ? new Date(interview.scheduledAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Time TBD";

  return (
    <LiveVideoPage
      interviewId={interviewId}
      candidateName={interview.application.candidate.fullName}
      recruiterName={recruiterName}
      jobTitle={jobTitle}
      scheduledTime={scheduledTime}
      role="candidate"
    />
  );
}
