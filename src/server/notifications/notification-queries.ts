/**
 * Notification data queries with pagination and authorization.
 */

import "server-only";

import { db } from "@/server/db";
import type {
  NotificationOutput,
  PaginatedNotificationResult,
  NotificationQuery,
} from "./notification-types";

const DEFAULT_PAGE_SIZE = 20;

/**
 * Get paginated notifications for a candidate.
 * Validates organization and ownership server-side.
 */
export async function getCandidateNotifications(
  organizationId: string,
  candidateId: string,
  options: NotificationQuery = {},
): Promise<PaginatedNotificationResult> {
  // Verify candidate
  const candidate = await db.candidate.findUnique({
    where: { id: candidateId },
    select: { organizationId: true, deletedAt: true },
  });

  if (!candidate || candidate.deletedAt || candidate.organizationId !== organizationId) {
    throw new Error("Candidate not found");
  }

  const limit = options.limit ?? DEFAULT_PAGE_SIZE;
  const cursor = options.cursor;

  // Fetch one extra to determine if there are more
  const notifications = await db.notification.findMany({
    where: {
      organizationId,
      recipientCandidateId: candidateId,
      archivedAt: null,
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    ...(cursor && {
      skip: 1,
      cursor: { id: cursor },
    }),
  });

  const hasMore = notifications.length > limit;
  const items = notifications.slice(0, limit);

  return {
    notifications: items as NotificationOutput[],
    nextCursor: hasMore ? items[items.length - 1]?.id : null,
    hasMore,
  };
}

/**
 * Get paginated notifications for a staff member.
 * Validates organization and ownership server-side.
 */
export async function getStaffNotifications(
  organizationId: string,
  userId: string,
  options: NotificationQuery = {},
): Promise<PaginatedNotificationResult> {
  // Verify user
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { organizationId: true, deletedAt: true },
  });

  if (!user || user.deletedAt || user.organizationId !== organizationId) {
    throw new Error("User not found");
  }

  const limit = options.limit ?? DEFAULT_PAGE_SIZE;
  const cursor = options.cursor;

  // Fetch one extra to determine if there are more
  const notifications = await db.notification.findMany({
    where: {
      organizationId,
      recipientUserId: userId,
      archivedAt: null,
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    ...(cursor && {
      skip: 1,
      cursor: { id: cursor },
    }),
  });

  const hasMore = notifications.length > limit;
  const items = notifications.slice(0, limit);

  return {
    notifications: items as NotificationOutput[],
    nextCursor: hasMore ? items[items.length - 1]?.id : null,
    hasMore,
  };
}

/**
 * Get recent notifications for candidate (for dropdown/bell).
 * Limits to 5 most recent.
 */
export async function getRecentCandidateNotifications(
  organizationId: string,
  candidateId: string,
  limit = 5,
): Promise<NotificationOutput[]> {
  // Verify candidate
  const candidate = await db.candidate.findUnique({
    where: { id: candidateId },
    select: { organizationId: true, deletedAt: true },
  });

  if (!candidate || candidate.deletedAt || candidate.organizationId !== organizationId) {
    throw new Error("Candidate not found");
  }

  return (await db.notification.findMany({
    where: {
      organizationId,
      recipientCandidateId: candidateId,
      archivedAt: null,
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  })) as NotificationOutput[];
}

/**
 * Get recent notifications for staff (for dropdown/bell).
 * Limits to 5 most recent.
 */
export async function getRecentStaffNotifications(
  organizationId: string,
  userId: string,
  limit = 5,
): Promise<NotificationOutput[]> {
  // Verify user
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { organizationId: true, deletedAt: true },
  });

  if (!user || user.deletedAt || user.organizationId !== organizationId) {
    throw new Error("User not found");
  }

  return (await db.notification.findMany({
    where: {
      organizationId,
      recipientUserId: userId,
      archivedAt: null,
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  })) as NotificationOutput[];
}
