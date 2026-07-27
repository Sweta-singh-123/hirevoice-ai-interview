/**
 * Notification type definitions and interfaces.
 */

import type {
  NotificationRecipientType,
  NotificationType,
} from "@/generated/prisma/client";

export interface NotificationInput {
  organizationId: string;
  recipientType: NotificationRecipientType;
  recipientCandidateId?: string | null;
  recipientUserId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl?: string | null;
  relatedInterviewId?: string | null;
  relatedCandidateId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface NotificationOutput {
  id: string;
  organizationId: string;
  recipientType: NotificationRecipientType;
  recipientCandidateId: string | null;
  recipientUserId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl: string | null;
  relatedInterviewId: string | null;
  relatedCandidateId: string | null;
  metadata: Record<string, unknown> | null;
  readAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationQuery {
  limit?: number;
  cursor?: string;
  orderBy?: "newest" | "oldest";
}

export interface PaginatedNotificationResult {
  notifications: NotificationOutput[];
  nextCursor: string | null;
  hasMore: boolean;
}
