import { requireCandidateSession } from "@/server/candidate-guard-auth";
import { db } from "@/server/db";
import { CandidateShell } from "@/components/candidate/CandidateShell";
import { Card } from "@/components/ui/Card";
import Link from "next/link";

export default async function CandidateInterviewsPage() {
  const { candidateId, organizationId } = await requireCandidateSession();

  // Get candidate
  const candidate = await db.candidate.findUnique({
    where: { id: candidateId },
  });

  if (!candidate) {
    return <div>Candidate not found</div>;
  }

  // Get all candidate interviews
  const interviews = await db.interview.findMany({
    where: {
      application: {
        candidate: {
          id: candidateId,
          organizationId,
        },
      },
      deletedAt: null,
    },
    include: {
      application: {
        include: {
          job: true,
        },
      },
    },
    orderBy: {
      scheduledAt: "desc",
    },
  });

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

  return (
    <CandidateShell candidateName={candidate.fullName}>
      <div className="space-y-6">
        {/* Header */}
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            My Interviews
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            View all your scheduled and completed interviews.
          </p>
        </div>

        {/* Interviews List */}
        {interviews.length === 0 ? (
          <Card className="p-12 text-center">
            <p className="text-slate-600 dark:text-slate-400">
              You don&apos;t have any interviews scheduled yet.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4">
            {interviews.map((interview) => (
              <Card
                key={interview.id}
                className="p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4">
                  <div className="flex-1 space-y-3">
                    {/* Job Title */}
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {interview.application.job?.title || "Interview"}
                    </h3>

                    {/* Interview Details */}
                    <div className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
                      <p>
                        Type:{" "}
                        <span className="font-medium text-slate-900 dark:text-white">
                          {interview.type.replace(/_/g, " ")}
                        </span>
                      </p>
                      {interview.scheduledAt && (
                        <p>
                          Scheduled:{" "}
                          <span className="font-medium text-slate-900 dark:text-white">
                            {new Date(interview.scheduledAt).toLocaleDateString(
                              "en-US",
                              {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              },
                            )}{" "}
                            at{" "}
                            {new Date(interview.scheduledAt).toLocaleTimeString(
                              "en-US",
                              { hour: "2-digit", minute: "2-digit" },
                            )}
                          </span>
                        </p>
                      )}
                      {interview.durationMinutes && (
                        <p>
                          Duration:{" "}
                          <span className="font-medium text-slate-900 dark:text-white">
                            {interview.durationMinutes} minutes
                          </span>
                        </p>
                      )}
                    </div>

                    {/* Status Badge */}
                    <div className="flex items-center gap-2 pt-2">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(
                          interview.status,
                        )}`}
                      >
                        {statusLabels[interview.status] || interview.status}
                      </span>
                    </div>
                  </div>

                  {/* Action Button */}
                  <Link
                    href={`/candidate/interviews/${interview.id}`}
                    className="flex-shrink-0 px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium text-sm text-center transition-colors"
                  >
                    View Details
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </CandidateShell>
  );
}
