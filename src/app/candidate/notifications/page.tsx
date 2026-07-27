import { requireCandidateSession } from "@/server/candidate-guard-auth";
import { getCandidateNotifications } from "@/server/notifications/notification-queries";
import { CandidateShell } from "@/components/candidate/CandidateShell";
import { Card } from "@/components/ui/Card";
import { db } from "@/server/db";
import Link from "next/link";

export default async function CandidateNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { candidateId, organizationId } = await requireCandidateSession();
  const params = await searchParams;

  const candidate = await db.candidate.findUnique({
    where: { id: candidateId },
  });

  if (!candidate) {
    return <div>Candidate not found</div>;
  }

  const result = await getCandidateNotifications(
    organizationId,
    candidateId,
    {
      limit: 20,
      cursor: params.cursor,
    },
  );

  const getTypeColor = (type: string): string => {
    switch (type) {
      case "INTERVIEW_ASSIGNED":
      case "INTERVIEW_RESCHEDULED":
      case "NEXT_ROUND_INVITATION":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200";
      case "INTERVIEW_CANCELLED":
      case "INTERVIEW_EXPIRED":
        return "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200";
      case "INTERVIEW_COMPLETED":
      case "INTERVIEW_STARTING_SOON":
        return "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200";
      case "STATUS_UPDATED":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200";
      default:
        return "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200";
    }
  };

  const getTypeLabel = (type: string): string => {
    return type.replace(/_/g, " ");
  };

  return (
    <CandidateShell candidateName={candidate.fullName}>
      <div className="space-y-6 max-w-2xl">
        {/* Header */}
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Stay updated on your interview status and opportunities.
          </p>
        </div>

        {/* Notifications List */}
        {result.notifications.length === 0 ? (
          <Card className="p-12 text-center">
            <svg
              className="w-16 h-16 mx-auto text-slate-300 dark:text-slate-600 mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
            <p className="text-slate-600 dark:text-slate-400">
              You don&apos;t have any notifications yet.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {result.notifications.map((notification) => (
              <Card
                key={notification.id}
                className={`p-4 transition-colors ${
                  !notification.readAt
                    ? "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700"
                    : ""
                }`}
              >
                <div className="flex gap-4">
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {notification.title}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium flex-shrink-0 ${getTypeColor(
                          notification.type,
                        )}`}
                      >
                        {getTypeLabel(notification.type)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                      {notification.message}
                    </p>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-500 dark:text-slate-500">
                        {new Date(notification.createdAt).toLocaleDateString(
                          "en-US",
                          {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          },
                        )}
                      </p>
                      {!notification.readAt && (
                        <span className="inline-flex items-center w-2 h-2 rounded-full bg-blue-600"></span>
                      )}
                    </div>
                  </div>

                  {notification.actionUrl && (
                    <Link
                      href={notification.actionUrl}
                      className="px-3 py-2 text-xs font-medium text-red-600 hover:text-red-700 border border-red-600 hover:border-red-700 rounded transition-colors flex-shrink-0"
                    >
                      View
                    </Link>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Pagination */}
        {(result.nextCursor || params.cursor) && (
          <div className="flex justify-between items-center pt-4">
            {params.cursor && (
              <Link
                href="/candidate/notifications"
                className="text-sm text-red-600 hover:text-red-700 font-medium"
              >
                ← Previous
              </Link>
            )}
            {result.nextCursor && (
              <Link
                href={`/candidate/notifications?cursor=${result.nextCursor}`}
                className="text-sm text-red-600 hover:text-red-700 font-medium ml-auto"
              >
                Next →
              </Link>
            )}
          </div>
        )}
      </div>
    </CandidateShell>
  );
}
