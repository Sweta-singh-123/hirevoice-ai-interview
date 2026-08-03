"use client";

import { Card } from "@/components/ui/Card";
import type { CandidateStatusHistory, OfferStatusHistory, AuditLog, Prisma } from "@/generated/prisma/client";

interface Activity {
  id: string;
  timestamp: Date;
  type: "status" | "offer" | "audit";
  title: string;
  description: string;
  actor?: string;
  metadata?: Prisma.JsonValue;
}

interface ActivityTimelineProps {
  statusHistory?: CandidateStatusHistory[];
  offerHistory?: OfferStatusHistory[];
  auditLogs?: AuditLog[];
  actorNames?: Record<string, string>;
}

export function ActivityTimeline({
  statusHistory = [],
  offerHistory = [],
  auditLogs = [],
  actorNames = {},
}: ActivityTimelineProps) {
  const activities: Activity[] = [];

  // Add status history
  statusHistory.forEach((h) => {
    activities.push({
      id: `status-${h.id}`,
      timestamp: h.createdAt,
      type: "status",
      title: "Status Updated",
      description: `${h.fromStatus || "Initial"} → ${h.toStatus}`,
      actor: actorNames[h.publishedById],
      metadata: { message: h.message },
    });
  });

  // Add offer history
  offerHistory.forEach((h) => {
    activities.push({
      id: `offer-${h.id}`,
      timestamp: h.createdAt,
      type: "offer",
      title: "Offer Status Changed",
      description: `${h.fromStatus || "Initial"} → ${h.toStatus}`,
      actor: actorNames[h.changedById],
      metadata: { reason: h.reason },
    });
  });

  // Add selected audit logs
  auditLogs.forEach((log) => {
    if (
      log.action.startsWith("candidate.") ||
      log.action.startsWith("offer.") ||
      log.action === "application.created"
    ) {
      activities.push({
        id: log.id,
        timestamp: log.createdAt,
        type: "audit",
        title: log.action,
        description: log.action.replace(/^[^.]+\./, "").replace(/\./g, " "),
        actor: actorNames[log.actorId || ""],
        metadata: log.metadata,
      });
    }
  });

  // Sort by timestamp descending (newest first)
  activities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  if (activities.length === 0) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-muted">No activity yet</p>
      </Card>
    );
  }

  const typeColors = {
    status: "border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-950",
    offer: "border-green-300 bg-green-50 dark:border-green-700 dark:bg-green-950",
    audit: "border-gray-300 bg-gray-50 dark:border-gray-700 dark:bg-gray-900",
  };

  const typeIcons = {
    status: "📋",
    offer: "📄",
    audit: "📝",
  };

  return (
    <Card className="p-6">
      <h3 className="font-semibold mb-6 text-foreground">Activity Timeline</h3>

      <div className="space-y-4">
        {activities.map((activity, index) => (
          <div key={activity.id} className="relative">
            {/* Timeline line */}
            {index !== activities.length - 1 && (
              <div className="absolute left-5 top-12 w-0.5 h-8 bg-gray-200 dark:bg-gray-700" />
            )}

            {/* Activity item */}
            <div className={`border-l-4 p-4 rounded ${typeColors[activity.type]}`}>
              <div className="flex items-start gap-3">
                <span className="text-lg mt-0.5">{typeIcons[activity.type]}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-sm text-foreground">
                        {activity.title}
                      </p>
                      <p className="text-xs text-muted mt-0.5">{activity.description}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs text-muted whitespace-nowrap">
                        {activity.timestamp.toLocaleDateString()}
                      </p>
                      <p className="text-xs text-muted">
                        {activity.timestamp.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>

                  {/* Actor info */}
                  {activity.actor && (
                    <p className="text-xs text-muted mt-2">By: {activity.actor}</p>
                  )}

                  {/* Metadata */}
                  {activity.metadata &&
                    typeof activity.metadata === "object" &&
                    activity.metadata !== null && (
                      <>
                        {(activity.metadata as Record<string, unknown>)
                          .message && (
                          <div className="mt-2 bg-white dark:bg-surface-muted p-2 rounded text-xs">
                            <p className="font-medium text-muted">Message:</p>
                            <p className="text-foreground">
                              {String((activity.metadata as Record<string, unknown>).message)}
                            </p>
                          </div>
                        )}
                        {(activity.metadata as Record<string, unknown>)
                          .reason && (
                          <div className="mt-2 bg-white dark:bg-surface-muted p-2 rounded text-xs">
                            <p className="font-medium text-muted">Reason:</p>
                            <p className="text-foreground">
                              {String((activity.metadata as Record<string, unknown>).reason)}
                            </p>
                          </div>
                        )}
                      </>
                    )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
