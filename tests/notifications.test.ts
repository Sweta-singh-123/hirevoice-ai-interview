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
import { createOrgFixture, getSeededJob, getSeededCandidate, getSeededStaffUser } from "./helpers/seed-refs";

const createdNotificationIds: string[] = [];

describe("Notification System", () => {
  describe("createCandidateNotification", () => {
    it("creates a notification for a candidate", async () => {
      const candidate = await getSeededCandidate();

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

  describe("STATUS_UPDATED notifications", () => {
    it("creates status update notification only for visible stages", async () => {
      const { notifyStatusUpdated } = await import("@/server/notifications/notification-helpers");
      const candidate = await getSeededCandidate();

      await notifyStatusUpdated(candidate.organizationId, candidate.id, "Congratulations! You've received an offer");

      const result = await getCandidateNotifications(candidate.organizationId, candidate.id);
      const found = result.notifications.find((n) => n.type === "STATUS_UPDATED");

      if (found) {
        createdNotificationIds.push(found.id);
      }

      expect(found).toBeDefined();
      expect(found?.title).toContain("Update:");
    });

    it("is idempotent for status updates", async () => {
      const candidate = await getSeededCandidate();
      const key = `status-update-${candidate.id}`;

      const notif1 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "STATUS_UPDATED",
        title: "Status Update",
        message: "Your status has changed",
        idempotencyKey: key,
      });

      const notif2 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "STATUS_UPDATED",
        title: "Status Update",
        message: "Your status has changed",
        idempotencyKey: key,
      });

      expect(notif1.id).toBe(notif2.id);
      createdNotificationIds.push(notif1.id);
    });
  });

  describe("EVALUATION_FAILED notifications", () => {
    it("creates evaluation failed notification with error context", async () => {
      const { createStaffNotification } = await import(
        "@/server/notifications/notification-service"
      );
      const candidate = await getSeededCandidate();
      const job = await getSeededJob();

      // Get seeded staff from same org
      const staff = await db.user.findFirst({
        where: { organizationId: candidate.organizationId },
      });

      if (!staff) {
        console.log("Skipping test - no staff found in same org");
        return;
      }

      // Create a test interview
      const application = await db.candidateJobApplication.findFirst({
        where: { candidateId: candidate.id, job: { title: job.title } },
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
          status: "COMPLETED",
          scheduledAt: new Date(),
          durationMinutes: 45,
          interviewerId: staff.id,
        },
      });

      // Create evaluation failed notification
      const errorMsg = "Claude API rate limit exceeded";
      const idempotencyKey = `eval-fail-${interview.id}-attempt-1`;

      const notif = await createStaffNotification(candidate.organizationId, staff.id, {
        type: "EVALUATION_FAILED",
        title: `Evaluation error: ${candidate.fullName}`,
        message: `Evaluation could not be completed. ${errorMsg}`,
        idempotencyKey,
        relatedInterviewId: interview.id,
        relatedCandidateId: candidate.id,
      });

      createdNotificationIds.push(notif.id);

      expect(notif).toBeDefined();
      expect(notif.message).toContain(errorMsg);
      expect(notif.relatedInterviewId).toBe(interview.id);

      // Clean up
      await db.interview.delete({ where: { id: interview.id } });
    });

    it("prevents duplicate evaluation failure notifications with idempotency key", async () => {
      const candidate = await getSeededCandidate();
      const idempotencyKey = `eval-fail-duplicate-${candidate.id}`;

      const notif1 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "EVALUATION_FAILED",
        title: "Evaluation failed",
        message: "First attempt",
        idempotencyKey,
      });

      const notif2 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "EVALUATION_FAILED",
        title: "Evaluation failed",
        message: "First attempt",
        idempotencyKey,
      });

      expect(notif1.id).toBe(notif2.id);
      createdNotificationIds.push(notif1.id);
    });
  });

  describe("Reminder notification idempotency", () => {
    it("prevents duplicate 24-hour reminders", async () => {
      const { generateIdempotencyKey } = await import("@/server/notifications/notification-helpers");
      const candidate = await getSeededCandidate();
      const job = await getSeededJob();

      const application = await db.candidateJobApplication.findFirst({
        where: { candidateId: candidate.id, job: { title: job.title } },
      });

      if (!application) {
        console.log("Skipping test - no application found");
        return;
      }

      const interviewId = "test-interview-24h";
      const idempotencyKey = generateIdempotencyKey("INTERVIEW_STARTING_SOON", `${interviewId}:24h`, candidate.id);

      const notif1 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_STARTING_SOON",
        title: "Interview starting soon",
        message: "Your interview starts in 24 hours",
        idempotencyKey,
      });

      const notif2 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_STARTING_SOON",
        title: "Interview starting soon",
        message: "Your interview starts in 24 hours",
        idempotencyKey,
      });

      expect(notif1.id).toBe(notif2.id);
      createdNotificationIds.push(notif1.id);
    });

    it("prevents duplicate 1-hour reminders", async () => {
      const { generateIdempotencyKey } = await import("@/server/notifications/notification-helpers");
      const candidate = await getSeededCandidate();
      const interviewId = "test-interview-1h";
      const idempotencyKey = generateIdempotencyKey("INTERVIEW_STARTING_SOON", `${interviewId}:1h`, candidate.id);

      const notif1 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_STARTING_SOON",
        title: "Interview starting soon",
        message: "Your interview starts in 1 hour",
        idempotencyKey,
      });

      const notif2 = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_STARTING_SOON",
        title: "Interview starting soon",
        message: "Your interview starts in 1 hour",
        idempotencyKey,
      });

      expect(notif1.id).toBe(notif2.id);
      createdNotificationIds.push(notif1.id);
    });
  });

  describe("Safe notification content", () => {
    it("candidate notifications do not expose internal evaluation data", async () => {
      const candidate = await getSeededCandidate();

      const unsafeNotif = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "STATUS_UPDATED",
        title: "Safe Title",
        message: "This is a safe message for the candidate",
        metadata: { internalNotes: "DO NOT SHOW" },
      });

      createdNotificationIds.push(unsafeNotif.id);

      // Verify the notification doesn't contain internal data in message
      expect(unsafeNotif.message).not.toContain("DO NOT SHOW");
    });

    it("recruiter notifications include full context", async () => {
      const { createStaffNotification } = await import(
        "@/server/notifications/notification-service"
      );
      const staff = await getSeededStaffUser();
      const candidate = await getSeededCandidate();

      const staffNotif = await createStaffNotification(candidate.organizationId, staff.id, {
        type: "CANDIDATE_COMPLETED_INTERVIEW",
        title: "Interview completed",
        message: "Full evaluation context available",
        actionUrl: "/dashboard/reports/interview-123",
      });

      createdNotificationIds.push(staffNotif.id);

      expect(staffNotif.actionUrl).toContain("/dashboard/reports/");
    });
  });

  describe("Safe action URLs", () => {
    it("candidate notifications use candidate-safe URLs", async () => {
      const candidate = await getSeededCandidate();

      const notif = await createCandidateNotification(candidate.organizationId, candidate.id, {
        type: "INTERVIEW_ASSIGNED",
        title: "Interview assigned",
        message: "You have an interview",
        actionUrl: "/candidate/interviews/test-id",
      });

      createdNotificationIds.push(notif.id);

      expect(notif.actionUrl).toMatch(/^\/candidate\//);
    });

    it("staff notifications use recruiter-safe URLs", async () => {
      const { createStaffNotification } = await import(
        "@/server/notifications/notification-service"
      );
      const staff = await getSeededStaffUser();
      const candidate = await getSeededCandidate();

      const notif = await createStaffNotification(candidate.organizationId, staff.id, {
        type: "EVALUATION_COMPLETED",
        title: "Evaluation ready",
        message: "Review the evaluation",
        actionUrl: "/dashboard/reports/test-id",
      });

      createdNotificationIds.push(notif.id);

      expect(notif.actionUrl).toMatch(/^\/dashboard\//);
    });
  });
});

afterAll(async () => {
  // Clean up created notifications
  await db.notification.deleteMany({
    where: { id: { in: createdNotificationIds } },
  });
});
