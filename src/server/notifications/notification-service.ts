/**
 * Core notification service for creating and managing in-app notifications.
 * Handles candidate and staff notifications with full org isolation.
 */

import "server-only";

import { db } from "@/server/db";
import type { NotificationRecipientType, NotificationType } from "@/generated/prisma/client";
import type { NotificationOutput } from "./notification-types";

/**
 * Create a notification for a candidate.
 * Validates organization scoping server-side.
 * Idempotent: same event key won't create duplicate notifications.
 */
export async function createCandidateNotification(
  organizationId: string,
  candidateId: string,
  input: {
    type: NotificationType;
    title: string;
    message: string;
    actionUrl?: string | null;
    relatedInterviewId?: string | null;
    metadata?: Record<string, unknown> | null;
    idempotencyKey?: string;
  },
): Promise<NotificationOutput> {
  // Verify candidate exists and belongs to organization
  const candidate = await db.candidate.findUnique({
    where: { id: candidateId },
    select: { id: true, organizationId: true, deletedAt: true },
  });

  if (!candidate || candidate.deletedAt || candidate.organizationId !== organizationId) {
    throw new Error("Candidate not found or does not belong to this organization");
  }

  // Check for duplicate using idempotency key if provided
  if (input.idempotencyKey) {
    const existing = await db.notification.findFirst({
      where: {
        organizationId,
        recipientCandidateId: candidateId,
        type: input.type,
        metadata: {
          path: ["idempotencyKey"],
          equals: input.idempotencyKey,
        },
      },
    });

    if (existing) {
      return existing as NotificationOutput;
    }
  }

  const notification = await db.notification.create({
    data: {
      organizationId,
      recipientType: "CANDIDATE" as NotificationRecipientType,
      recipientCandidateId: candidateId,
      type: input.type,
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl,
      relatedInterviewId: input.relatedInterviewId,
      metadata:
        input.idempotencyKey || input.metadata
          ? JSON.parse(
              JSON.stringify({
                ...(input.metadata || {}),
                ...(input.idempotencyKey && { idempotencyKey: input.idempotencyKey }),
              }),
            )
          : undefined,
    },
  });

  return notification as NotificationOutput;
}

/**
 * Create a notification for a staff member.
 * Validates organization scoping server-side.
 * Idempotent: same event key won't create duplicate notifications.
 */
export async function createStaffNotification(
  organizationId: string,
  userId: string,
  input: {
    type: NotificationType;
    title: string;
    message: string;
    actionUrl?: string | null;
    relatedInterviewId?: string | null;
    relatedCandidateId?: string | null;
    metadata?: Record<string, unknown> | null;
    idempotencyKey?: string;
  },
): Promise<NotificationOutput> {
  // Verify user exists and belongs to organization
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, organizationId: true, deletedAt: true },
  });

  if (!user || user.deletedAt || user.organizationId !== organizationId) {
    throw new Error("User not found or does not belong to this organization");
  }

  // Check for duplicate using idempotency key if provided
  if (input.idempotencyKey) {
    const existing = await db.notification.findFirst({
      where: {
        organizationId,
        recipientUserId: userId,
        type: input.type,
        metadata: {
          path: ["idempotencyKey"],
          equals: input.idempotencyKey,
        },
      },
    });

    if (existing) {
      return existing as NotificationOutput;
    }
  }

  const notification = await db.notification.create({
    data: {
      organizationId,
      recipientType: "STAFF" as NotificationRecipientType,
      recipientUserId: userId,
      type: input.type,
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl,
      relatedInterviewId: input.relatedInterviewId,
      relatedCandidateId: input.relatedCandidateId,
      metadata:
        input.idempotencyKey || input.metadata
          ? JSON.parse(
              JSON.stringify({
                ...(input.metadata || {}),
                ...(input.idempotencyKey && { idempotencyKey: input.idempotencyKey }),
              }),
            )
          : undefined,
    },
  });

  return notification as NotificationOutput;
}

/**
 * Mark a single notification as read.
 * Validates ownership server-side.
 */
export async function markNotificationRead(
  notificationId: string,
  recipientCandidateId?: string,
  recipientUserId?: string,
): Promise<NotificationOutput> {
  const notification = await db.notification.findUnique({
    where: { id: notificationId },
  });

  if (!notification) {
    throw new Error("Notification not found");
  }

  // Verify ownership
  if (recipientCandidateId) {
    if (notification.recipientCandidateId !== recipientCandidateId) {
      throw new Error("Notification does not belong to this candidate");
    }
  } else if (recipientUserId) {
    if (notification.recipientUserId !== recipientUserId) {
      throw new Error("Notification does not belong to this user");
    }
  } else {
    throw new Error("Must provide either candidateId or userId");
  }

  const updated = await db.notification.update({
    where: { id: notificationId },
    data: { readAt: new Date() },
  });

  return updated as NotificationOutput;
}

/**
 * Mark all notifications as read for a recipient.
 * Validates ownership server-side.
 */
export async function markAllNotificationsRead(
  organizationId: string,
  recipientCandidateId?: string,
  recipientUserId?: string,
): Promise<number> {
  if (recipientCandidateId) {
    // Verify candidate
    const candidate = await db.candidate.findUnique({
      where: { id: recipientCandidateId },
      select: { organizationId: true, deletedAt: true },
    });

    if (!candidate || candidate.deletedAt || candidate.organizationId !== organizationId) {
      throw new Error("Candidate not found");
    }

    const result = await db.notification.updateMany({
      where: {
        organizationId,
        recipientCandidateId,
        readAt: null,
      },
      data: { readAt: new Date() },
    });

    return result.count;
  } else if (recipientUserId) {
    // Verify user
    const user = await db.user.findUnique({
      where: { id: recipientUserId },
      select: { organizationId: true, deletedAt: true },
    });

    if (!user || user.deletedAt || user.organizationId !== organizationId) {
      throw new Error("User not found");
    }

    const result = await db.notification.updateMany({
      where: {
        organizationId,
        recipientUserId,
        readAt: null,
      },
      data: { readAt: new Date() },
    });

    return result.count;
  } else {
    throw new Error("Must provide either candidateId or userId");
  }
}

/**
 * Get unread notification count for a recipient.
 * Validates ownership server-side.
 */
export async function getUnreadNotificationCount(
  organizationId: string,
  recipientCandidateId?: string,
  recipientUserId?: string,
): Promise<number> {
  if (recipientCandidateId) {
    return await db.notification.count({
      where: {
        organizationId,
        recipientCandidateId,
        readAt: null,
        archivedAt: null,
      },
    });
  } else if (recipientUserId) {
    return await db.notification.count({
      where: {
        organizationId,
        recipientUserId,
        readAt: null,
        archivedAt: null,
      },
    });
  } else {
    throw new Error("Must provide either candidateId or userId");
  }
}
