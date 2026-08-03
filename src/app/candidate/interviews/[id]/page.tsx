import {
  requireCandidateSession,
  requireCandidateInterviewAccess,
} from "@/server/candidate-guard-auth";
import { startPortalInterview } from "@/server/actions/candidate-portal";
import { db } from "@/server/db";
import { CandidateShell } from "@/components/candidate/CandidateShell";
import { Card } from "@/components/ui/Card";
import Link from "next/link";

export default async function CandidateInterviewDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { candidateId, organizationId } = await requireCandidateSession();

  // Check interview access
  const accessResult = await requireCandidateInterviewAccess(
    id,
    candidateId,
    organizationId,
  );

  if (!accessResult.ok) {
    return <div>Unauthorized</div>;
  }

  const interview = accessResult.interview;

  // Get candidate
  const candidate = await db.candidate.findUnique({
    where: { id: candidateId },
  });

  if (!candidate) {
    return <div>Candidate not found</div>;
  }

  const statusLabels: Record<string, string> = {
    SCHEDULED: "Scheduled",
    IN_PROGRESS: "In Progress",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "SCHEDULED":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200";
      case "IN_PROGRESS":
        return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-200";
      case "COMPLETED":
        return "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200";
      case "CANCELLED":
        return "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200";
      default:
        return "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200";
    }
  };

  const canStart =
    interview.status === "SCHEDULED" &&
    interview.scheduledAt &&
    interview.scheduledAt <= new Date() &&
    interview.uid?.usageStatus === "UNUSED";

  return (
    <CandidateShell candidateName={candidate.fullName}>
      <div className="space-y-6 max-w-2xl">
        {/* Back Link */}
        <Link
          href="/candidate/interviews"
          className="text-red-600 hover:text-red-700 font-medium text-sm"
        >
          ← Back to interviews
        </Link>

        {/* Main Interview Card */}
        <Card className="p-8 space-y-6">
          {/* Header with Status */}
          <div className="flex justify-between items-start gap-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
                {interview.application.job?.title || "Interview"}
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                {interview.application.job?.description || ""}
              </p>
            </div>
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium flex-shrink-0 ${getStatusColor(
                interview.status,
              )}`}
            >
              {statusLabels[interview.status] || interview.status}
            </span>
          </div>

          <hr className="border-slate-200 dark:border-slate-700" />

          {/* Interview Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Interview Type */}
            <div>
              <h3 className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Interview Type
              </h3>
              <p className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
                {interview.type.replace(/_/g, " ")}
              </p>
            </div>

            {/* Duration */}
            {interview.durationMinutes && (
              <div>
                <h3 className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Duration
                </h3>
                <p className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
                  {interview.durationMinutes} minutes
                </p>
              </div>
            )}

            {/* Scheduled Date/Time */}
            {interview.scheduledAt && (
              <div>
                <h3 className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Scheduled Date & Time
                </h3>
                <p className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
                  {new Date(interview.scheduledAt).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
                <p className="text-slate-600 dark:text-slate-400 mt-1">
                  {new Date(interview.scheduledAt).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  })}
                </p>
              </div>
            )}

            {/* Timezone */}
            {interview.timezone && (
              <div>
                <h3 className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Timezone
                </h3>
                <p className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
                  {interview.timezone}
                </p>
              </div>
            )}
          </div>

          <hr className="border-slate-200 dark:border-slate-700" />

          {/* Recruiter Info */}
          {interview.interviewer ? (
            <div>
              <h3 className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-4">
                Recruiter Information
              </h3>
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg space-y-2">
                {interview.interviewer.name ? (
                  <p className="text-slate-900 dark:text-white">
                    <span className="font-medium">Name:</span> {interview.interviewer.name}
                  </p>
                ) : null}
                {interview.interviewer.email ? (
                  <p className="text-slate-900 dark:text-white">
                    <span className="font-medium">Email:</span>{" "}
                    <a
                      href={`mailto:${interview.interviewer.email}`}
                      className="text-red-600 hover:text-red-700"
                    >
                      {interview.interviewer.email}
                    </a>
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          <hr className="border-slate-200 dark:border-slate-700" />

          {/* Device Requirements */}
          <div>
            <h3 className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-4">
              Device Requirements
            </h3>
            <div className="space-y-2 text-slate-900 dark:text-white">
              <p className="flex items-center gap-2">
                <span className="text-lg">🎤</span>
                Microphone required
              </p>
              <p className="flex items-center gap-2">
                <span className="text-lg">🌐</span>
                Stable internet connection required
              </p>
              <p className="flex items-center gap-2">
                <span className="text-lg">🔊</span>
                Speakers or headphones required
              </p>
            </div>
          </div>

          <hr className="border-slate-200 dark:border-slate-700" />

          {/* Actions */}
          <div className="space-y-3 pt-2">
            {canStart ? (
              <form
                action={async () => {
                  "use server";
                  await startPortalInterview(interview.id);
                }}
              >
                <button
                  type="submit"
                  className="w-full px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium text-center transition-colors"
                >
                  Start Interview
                </button>
              </form>
            ) : interview.status === "IN_PROGRESS" ? (
              <form
                action={async () => {
                  "use server";
                  await startPortalInterview(interview.id);
                }}
              >
                <button
                  type="submit"
                  className="w-full px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium text-center transition-colors"
                >
                  Continue Interview
                </button>
              </form>
            ) : interview.status === "COMPLETED" ? (
              <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg text-green-700 dark:text-green-200">
                This interview has been completed.
              </div>
            ) : interview.status === "CANCELLED" ? (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg text-red-700 dark:text-red-200">
                This interview has been cancelled.
              </div>
            ) : (
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg text-blue-700 dark:text-blue-200">
                This interview is not yet available. Please check back at the scheduled time.
              </div>
            )}
          </div>
        </Card>

        {/* Help Section */}
        <Card className="p-6 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700">
          <h3 className="font-semibold text-blue-900 dark:text-blue-200 mb-2">
            Need help?
          </h3>
          <p className="text-sm text-blue-800 dark:text-blue-300 mb-4">
            If you have any technical issues or questions about your interview, please contact your recruiter.
          </p>
        </Card>
      </div>
    </CandidateShell>
  );
}
