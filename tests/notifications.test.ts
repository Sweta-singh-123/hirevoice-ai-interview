import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  createCandidateNotification,
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadNotificationCount,
} from "@/server/notifications/notification-service";
import { getCandidateNotifications } from "@/server/notifications/notification-queries";
import { notifyInterviewAssigned } from "@/server/notifications/notification-helpers";
import { createOrgFixture, getSeededJob, getSeededCandidate } from "./helpers/seed-refs";

const createdNotificationIds: string[] = [];

describe("Notification System", () => {
  describe("createCandidateNotification", () => {
    it("creates a notification for a candidate", async () => {
      const candidate = await getSeededCandidate();
      const job = await getSeededJob();

      const notif = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Test Interview",
        message: "You have a test interview",
        actionUrl: "/test",
      });

      createdNotificationIds.push(notif.id);

      expect(notif).toBeDefined();
      expect(notif.recipientCandidateId).toBe(candidate.id);
      expect(notif.title).toBe("Test Interview");
      expect(notif.readAt).toBeNull();
    });

    it("is idempotent with same idempotencyKey", async () => {
      const candidate = await getSeededCandidate();
      const key = "test-key-1";

      const notif1 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Test",
        message: "Test",
        idempotencyKey: key,
      });

      const notif2 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Test",
        message: "Test",
        idempotencyKey: key,
      });

      expect(notif1.id).toBe(notif2.id);
      createdNotificationIds.push(notif1.id);
    });

    it("rejects candidate from wrong organization", async () => {
      const { organization: org1 } = await createOrgFixture("Test Org 1");
      const { organization: org2 } = await createOrgFixture("Test Org 2");

      const candidate = await db.candidate.create({
        data: {
          organizationId: org1.id,
          fullName: "Test Candidate",
          email: `test-${Math.random()}@example.com`,
          skills: [],
        },
      });

      try {
        await createCandidateNotification(org2.id, candidate.id, {
          type: "INTERVIEW_ASSIGNED",
          title: "Test",
          message: "Test",
        });
        expect.fail("Should have thrown");
      } catch (error) {
        expect((error as Error).message).toContain("organization");
      }
    });
  });

  describe("markNotificationRead", () => {
    it("marks a notification as read", async () => {
      const candidate = await getSeededCandidate();

      const notif = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Test",
        message: "Test",
      });

      createdNotificationIds.push(notif.id);

      const marked = await markNotificationRead(notif.id, candidate.id);
      expect(marked.readAt).not.toBeNull();
    });

    it("prevents different candidate from marking as read", async () => {
      const candidate1 = await getSeededCandidate();
      const candidate2 = await db.candidate.create({
        data: {
          organizationId: candidate1.organizationId,
          fullName: "Another Candidate",
          email: `test-${Math.random()}@example.com`,
          skills: [],
        },
      });

      const notif = await createCandidateNotification(
        candidate1.organizationId,
        candidate1.id,
        {
          type: "INTERVIEW_ASSIGNED",
          title: "Test",
          message: "Test",
        },
      );

      createdNotificationIds.push(notif.id);

      try {
        await markNotificationRead(notif.id, candidate2.id);
        expect.fail("Should have thrown");
      } catch (error) {
        expect((error as Error).message).toContain("candidate");
      }
    });
  });

  describe("getUnreadNotificationCount", () => {
    it("counts unread notifications", async () => {
      const candidate = await getSeededCandidate();

      const notif1 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Test 1",
        message: "Test",
      });

      const notif2 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Test 2",
        message: "Test",
      });

      createdNotificationIds.push(notif1.id, notif2.id);

      const count = await getUnreadNotificationCount(candidate.organizationId, candidate.id);
      expect(count).toBeGreaterThanOrEqual(2);
    });
  });

  describe("markAllNotificationsRead", () => {
    it("marks all notifications as read", async () => {
      const candidate = await getSeededCandidate();

      const notif = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Test",
        message: "Test",
      });

      createdNotificationIds.push(notif.id);

      const count = await markAllNotificationsRead(candidate.organizationId, candidate.id);
      expect(count).toBeGreaterThanOrEqual(1);

      const unread = await getUnreadNotificationCount(candidate.organizationId, candidate.id);
      expect(unread).toBe(0);
    });
  });

  describe("getCandidateNotifications", () => {
    it("returns paginated notifications", async () => {
      const candidate = await getSeededCandidate();

      const notif = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Test",
        message: "Test",
      });

      createdNotificationIds.push(notif.id);

      const result = await getCandidateNotifications(candidate.organizationId, candidate.id);
      expect(result.notifications).toBeDefined();
      expect(Array.isArray(result.notifications)).toBe(true);
    });
  });

  describe("notifyInterviewAssigned", () => {
    it("creates interview assigned notification with valid interview", async () => {
      const candidate = await getSeededCandidate();
      const job = await getSeededJob();

      // Create a real interview to reference
      const application = await db.candidateJobApplication.findFirst({
        where: {
          candidateId: candidate.id,
          job: { title: job.title },
        },
      });

      if (!application) {
        console.log("Skipping test - no application found");
        return;
      }

      const interview = await db.interview.create({
        data: {
          organizationId: candidate.organizationId,
          applicationId: application.id,
          type: "TECHNICAL",
          status: "SCHEDULED",
          scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          durationMinutes: 45,
        },
      });

      await notifyInterviewAssigned(
        candidate.organizationId,
        candidate.id,
        interview.id,
        job.title,
        interview.scheduledAt || new Date(),
        45,
      );

      const result = await getCandidateNotifications(candidate.organizationId, candidate.id);
      const found = result.notifications.find((n) => n.type === "INTERVIEW_ASSIGNED");

      if (found) {
        createdNotificationIds.push(found.id);
      }

      expect(found).toBeDefined();
      expect(found?.title).toContain(job.title);
    });
  });
});

afterAll(async () => {
  // Clean up created notifications
  await db.notification.deleteMany({
    where: { id: { in: createdNotificationIds } },
  });
});
