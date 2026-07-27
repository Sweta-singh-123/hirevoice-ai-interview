import { requireCandidateSession } from "@/server/candidate-guard-auth";
import { db } from "@/server/db";
import { CandidateShell } from "@/components/candidate/CandidateShell";
import { Card } from "@/components/ui/Card";
import Link from "next/link";

export default async function CandidateDashboardPage() {
  const { candidateId, organizationId } = await requireCandidateSession();

  // Get candidate and interviews
  const candidate = await db.candidate.findUnique({
    where: { id: candidateId },
  });

  if (!candidate) {
    return <div>Candidate not found</div>;
  }

  // Get candidate's interviews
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
      uid: true,
    },
    orderBy: {
      scheduledAt: "desc",
    },
  });

  const upcomingInterviews = interviews.filter(
    (i) => i.status === "SCHEDULED" && i.scheduledAt && i.scheduledAt > new Date(),
  );

  const completedInterviews = interviews.filter(
    (i) => i.status === "COMPLETED",
  );

  return (
    <CandidateShell candidateName={candidate.fullName}>
      <div className="space-y-8">
        {/* Welcome Section */}
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            Welcome back, {candidate.fullName.split(" ")[0]}!
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Manage your interview schedule and track your progress.
          </p>
        </div>

        {/* Upcoming Interviews */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Upcoming Interviews
          </h2>
          {upcomingInterviews.length === 0 ? (
            <Card className="p-6 text-center text-slate-600 dark:text-slate-400">
              <p>No upcoming interviews scheduled</p>
            </Card>
          ) : (
            <div className="grid gap-4">
              {upcomingInterviews.map((interview) => (
                <Card key={interview.id} className="p-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        {interview.application.job?.title || "Interview"}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {interview.type.replace(/_/g, " ")}
                      </p>
                      {interview.scheduledAt && (
                        <p className="text-xs text-slate-500 dark:text-slate-500 mt-2">
                          {new Date(interview.scheduledAt).toLocaleDateString()}{" "}
                          at{" "}
                          {new Date(interview.scheduledAt).toLocaleTimeString(
                            "en-US",
                            { hour: "2-digit", minute: "2-digit" },
                          )}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/candidate/interviews/${interview.id}`}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium"
                    >
                      View Details
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Completed Interviews */}
        {completedInterviews.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              Completed Interviews
            </h2>
            <div className="grid gap-4">
              {completedInterviews.map((interview) => (
                <Card key={interview.id} className="p-4 opacity-75">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        {interview.application.job?.title || "Interview"}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Completed
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}
      </div>
    </CandidateShell>
  );
}
