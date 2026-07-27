import { requireStaffSession } from "@/server/staff-auth";
import { getStaffNotifications } from "@/server/notifications/notification-queries";
import Link from "next/link";

export default async function StaffNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { userId, organizationId } = await requireStaffSession();
  const params = await searchParams;

  const result = await getStaffNotifications(organizationId, userId, {
    limit: 20,
    cursor: params.cursor,
  });

  const getTypeColor = (type: string): string => {
    switch (type) {
      case "CANDIDATE_STARTED_INTERVIEW":
      case "CANDIDATE_COMPLETED_INTERVIEW":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200";
      case "EVALUATION_COMPLETED":
      case "EVALUATION_FAILED":
        return "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200";
      case "CANDIDATE_REQUIRES_REVIEW":
      case "EMAIL_DELIVERY_FAILED":
        return "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200";
      case "INTERVIEW_EXPIRED":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200";
      default:
        return "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200";
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-foreground">
          Notifications
        </h1>
        <p className="text-secondary-text">
          Track candidate progress, evaluation updates, and system alerts.
        </p>
      </div>

      {/* Notifications List */}
      {result.notifications.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-12 text-center dark:border-border dark:bg-surface">
          <p className="text-secondary-text">
            No notifications yet.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {result.notifications.map((notification) => (
            <div
              key={notification.id}
              className={`rounded-lg border ${
                !notification.readAt
                  ? "border-blue-200 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/20"
                  : "border-border bg-surface dark:border-border dark:bg-surface"
              } p-4 transition-colors`}
            >
              <div className="flex gap-4">
                <div className="flex-1">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {notification.title}
                    </h3>
                    <span
                      className={`inline-flex flex-shrink-0 items-center rounded px-2 py-1 text-xs font-medium ${getTypeColor(
                        notification.type,
                      )}`}
                    >
                      {notification.type.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="mb-2 text-sm text-secondary-text">
                    {notification.message}
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted">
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
                      <span className="inline-flex h-2 w-2 rounded-full bg-blue-600"></span>
                    )}
                  </div>
                </div>

                {notification.actionUrl && (
                  <Link
                    href={notification.actionUrl}
                    className="flex-shrink-0 rounded border border-brand-600 px-3 py-2 text-xs font-medium text-brand-600 hover:border-brand-700 hover:text-brand-700 transition-colors"
                  >
                    View
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {(result.nextCursor || params.cursor) && (
        <div className="flex justify-between items-center pt-4">
          {params.cursor && (
            <Link
              href="/dashboard/notifications"
              className="text-sm font-medium text-brand-600 hover:text-brand-700"
            >
              ← Previous
            </Link>
          )}
          {result.nextCursor && (
            <Link
              href={`/dashboard/notifications?cursor=${result.nextCursor}`}
              className="text-sm font-medium text-brand-600 hover:text-brand-700 ml-auto"
            >
              Next →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
