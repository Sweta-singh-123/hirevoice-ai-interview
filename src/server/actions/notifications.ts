/**
 * Server actions for notification operations.
 * Handle marking as read, pagination, etc.
 */

"use server";

import { requireCandidateSession } from "@/server/candidate-guard-auth";
import { requireStaffSession } from "@/server/staff-auth";
import {
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadNotificationCount,
} from "@/server/notifications/notification-service";
import {
  getRecentCandidateNotifications,
  getRecentStaffNotifications,
} from "@/server/notifications/notification-queries";
import { toActionError, type ActionResult } from "@/server/action-result";

export type MarkNotificationReadResult = ActionResult<{ success: boolean }>;
export type MarkAllReadResult = ActionResult<{ count: number }>;
export type GetUnreadCountResult = ActionResult<{ count: number }>;
export type GetRecentNotificationsResult = ActionResult<{
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    type: string;
    readAt: Date | null;
    createdAt: Date;
  }>;
  unreadCount: number;
}>;

/**
 * Candidate action: Mark notification as read.
 */
export async function markCandidateNotificationRead(
  notificationId: string,
): Promise<MarkNotificationReadResult> {
  try {
    const { candidateId } = await requireCandidateSession();

    await markNotificationRead(notificationId, candidateId);

    return {
      ok: true,
      data: { success: true },
    };
  } catch (error) {
    return toActionError<{ success: boolean }>(error);
  }
}

/**
 * Candidate action: Mark all notifications as read.
 */
export async function markAllCandidateNotificationsRead(): Promise<MarkAllReadResult> {
  try {
    const { candidateId, organizationId } = await requireCandidateSession();

    const count = await markAllNotificationsRead(organizationId, candidateId);

    return {
      ok: true,
      data: { count },
    };
  } catch (error) {
    return toActionError<{ count: number }>(error);
  }
}

/**
 * Candidate action: Get unread notification count.
 */
export async function getCandidateUnreadCount(): Promise<GetUnreadCountResult> {
  try {
    const { candidateId, organizationId } = await requireCandidateSession();

    const count = await getUnreadNotificationCount(organizationId, candidateId);

    return {
      ok: true,
      data: { count },
    };
  } catch (error) {
    return toActionError<{ count: number }>(error);
  }
}

/**
 * Candidate action: Get recent notifications for dropdown.
 */
export async function getRecentCandidateNotificationsAction(): Promise<GetRecentNotificationsResult> {
  try {
    const { candidateId, organizationId } = await requireCandidateSession();

    const [notifications, unreadCount] = await Promise.all([
      getRecentCandidateNotifications(organizationId, candidateId),
      getUnreadNotificationCount(organizationId, candidateId),
    ]);

    return {
      ok: true,
      data: {
        notifications: notifications.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          type: n.type,
          readAt: n.readAt,
          createdAt: n.createdAt,
        })),
        unreadCount,
      },
    };
  } catch (error) {
    return toActionError<{
      notifications: Array<{
        id: string;
        title: string;
        message: string;
        type: string;
        readAt: Date | null;
        createdAt: Date;
      }>;
      unreadCount: number;
    }>(error);
  }
}

/**
 * Staff action: Mark notification as read.
 */
export async function markStaffNotificationRead(
  notificationId: string,
): Promise<MarkNotificationReadResult> {
  try {
    const { userId } = await requireStaffSession();

    await markNotificationRead(notificationId, undefined, userId);

    return {
      ok: true,
      data: { success: true },
    };
  } catch (error) {
    return toActionError<{ success: boolean }>(error);
  }
}

/**
 * Staff action: Mark all notifications as read.
 */
export async function markAllStaffNotificationsRead(): Promise<MarkAllReadResult> {
  try {
    const { userId, organizationId } = await requireStaffSession();

    const count = await markAllNotificationsRead(organizationId, undefined, userId);

    return {
      ok: true,
      data: { count },
    };
  } catch (error) {
    return toActionError<{ count: number }>(error);
  }
}

/**
 * Staff action: Get unread notification count.
 */
export async function getStaffUnreadCount(): Promise<GetUnreadCountResult> {
  try {
    const { userId, organizationId } = await requireStaffSession();

    const count = await getUnreadNotificationCount(organizationId, undefined, userId);

    return {
      ok: true,
      data: { count },
    };
  } catch (error) {
    return toActionError<{ count: number }>(error);
  }
}

/**
 * Staff action: Get recent notifications for dropdown.
 */
export async function getRecentStaffNotificationsAction(): Promise<GetRecentNotificationsResult> {
  try {
    const { userId, organizationId } = await requireStaffSession();

    const [notifications, unreadCount] = await Promise.all([
      getRecentStaffNotifications(organizationId, userId),
      getUnreadNotificationCount(organizationId, undefined, userId),
    ]);

    return {
      ok: true,
      data: {
        notifications: notifications.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          type: n.type,
          readAt: n.readAt,
          createdAt: n.createdAt,
        })),
        unreadCount,
      },
    };
  } catch (error) {
    return toActionError<{
      notifications: Array<{
        id: string;
        title: string;
        message: string;
        type: string;
        readAt: Date | null;
        createdAt: Date;
      }>;
      unreadCount: number;
    }>(error);
  }
}
