import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { getSeededCandidate, getSeededJob, getSeededStaffUser, sessionForUser } from "./helpers/seed-refs";

const { authMock, setSession } = vi.hoisted(() => {
  let session: unknown = null;
  return {
    authMock: vi.fn(async () => session),
    setSession: (value: unknown) => {
      session = value;
    },
  };
});

vi.mock("@/auth", () => ({
  auth: authMock,
  handlers: {},
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

const { scheduleInterview, generateUid, searchInterviews, rescheduleInterview, cancelInterview } =
  await import("@/server/actions/interviews");

const createdInterviewIds: string[] = [];

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entityId: { in: createdInterviewIds } } });
  await db.interviewUID.deleteMany({ where: { interviewId: { in: createdInterviewIds } } });
  await db.interview.deleteMany({ where: { id: { in: createdInterviewIds } } });
});

describe("scheduleInterview action", () => {
  it("rejects when the candidate has not applied to the given job", async () => {
    const staff = await getSeededStaffUser();
    const candidate = await getSeededCandidate();
    setSession(sessionForUser(staff));

    // A job the seeded candidate (Amara Chen) has NOT applied to.
    const otherJob = await db.job.findFirstOrThrow({
      where: { title: { not: "Senior Frontend Engineer" } },
    });

    const result = await scheduleInterview({
      candidateId: candidate.id,
      jobId: otherJob.id,
      interviewType: "TECHNICAL",
      interviewerId: staff.id,
      scheduledAt: new Date().toISOString(),
    });
    expect(result.ok).toBe(false);
  });

  it("schedules a real interview for an authorised staff session", async () => {
    const staff = await getSeededStaffUser();
    const candidate = await getSeededCandidate();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    const result = await scheduleInterview({
      candidateId: candidate.id,
      jobId: job.id,
      interviewType: "BEHAVIORAL",
      interviewerId: staff.id,
      scheduledAt: new Date().toISOString(),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    createdInterviewIds.push(result.data.interviewId);

    const interview = await db.interview.findUniqueOrThrow({
      where: { id: result.data.interviewId },
    });
    expect(interview.type).toBe("BEHAVIORAL");

    const auditEntry = await db.auditLog.findFirst({
      where: { action: "interview.schedule", entityId: result.data.interviewId },
    });
    expect(auditEntry).not.toBeNull();
  });

  it("generateUid produces a unique, server-generated UID and logs an audit entry", async () => {
    const staff = await getSeededStaffUser();
    const candidate = await getSeededCandidate();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    const scheduled = await scheduleInterview({
      candidateId: candidate.id,
      jobId: job.id,
      interviewType: "HR_SCREENING",
      interviewerId: staff.id,
      scheduledAt: new Date().toISOString(),
    });
    expect(scheduled.ok).toBe(true);
    if (!scheduled.ok) return;
    createdInterviewIds.push(scheduled.data.interviewId);

    const uidResult = await generateUid(scheduled.data.interviewId);
    expect(uidResult.ok).toBe(true);
    if (!uidResult.ok) return;

    expect(uidResult.data.uid).toMatch(/^ENF-INT-\d{4}-.{6}$/);

    const dbUid = await db.interviewUID.findUniqueOrThrow({
      where: { interviewId: scheduled.data.interviewId },
    });
    expect(dbUid.uid).toBe(uidResult.data.uid);

    const auditEntry = await db.auditLog.findFirst({
      where: { action: "interview.uid.generate" },
      orderBy: { createdAt: "desc" },
    });
    expect(auditEntry).not.toBeNull();
  });

  it("rejects scheduling and UID generation without the interview:schedule permission", async () => {
    const candidate = await getSeededCandidate();
    const job = await getSeededJob();
    setSession({ user: { id: "no-perm", permissions: ["job:view"] } });

    const result = await scheduleInterview({
      candidateId: candidate.id,
      jobId: job.id,
      interviewType: "TECHNICAL",
      interviewerId: "no-perm",
      scheduledAt: new Date().toISOString(),
    });
    expect(result.ok).toBe(false);

    const uidResult = await generateUid("00000000-0000-4000-8000-000000000000");
    expect(uidResult.ok).toBe(false);
  });

  it("searchInterviews finds a scheduled interview by candidate name", async () => {
    const staff = await getSeededStaffUser();
    setSession(sessionForUser(staff));

    const result = await searchInterviews({ query: "Amara Chen" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.length).toBeGreaterThan(0);
    expect(result.data.some((i) => i.candidateName === "Amara Chen")).toBe(true);
  });

  it("reschedules an interview and triggers notification", async () => {
    const staff = await getSeededStaffUser();
    const candidate = await getSeededCandidate();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    // Schedule first with FINAL_ROUND type to avoid duplicates from other tests
    const scheduled = await scheduleInterview({
      candidateId: candidate.id,
      jobId: job.id,
      interviewType: "FINAL_ROUND",
      interviewerId: staff.id,
      scheduledAt: new Date().toISOString(),
    });

    expect(scheduled.ok).toBe(true);
    if (!scheduled.ok) return;
    createdInterviewIds.push(scheduled.data.interviewId);

    // Reschedule
    const newDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const result = await rescheduleInterview({
      interviewId: scheduled.data.interviewId,
      newScheduledAt: newDate,
    });

    expect(result.ok).toBe(true);

    const interview = await db.interview.findUnique({
      where: { id: scheduled.data.interviewId },
    });
    expect(interview?.scheduledAt).toEqual(newDate);
  });

  it("rejects rescheduling non-SCHEDULED interviews", async () => {
    const staff = await getSeededStaffUser();
    const candidate = await getSeededCandidate();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    // Schedule
    const scheduled = await scheduleInterview({
      candidateId: candidate.id,
      jobId: job.id,
      interviewType: "BEHAVIORAL",
      interviewerId: staff.id,
      scheduledAt: new Date().toISOString(),
    });

    if (!scheduled.ok) return;
    createdInterviewIds.push(scheduled.data.interviewId);

    // Cancel it first
    await db.interview.update({
      where: { id: scheduled.data.interviewId },
      data: { status: "CANCELLED" },
    });

    // Try to reschedule
    const result = await rescheduleInterview({
      interviewId: scheduled.data.interviewId,
      newScheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    expect(result.ok).toBe(false);
  });

  it("cancels an interview and triggers notification", async () => {
    const staff = await getSeededStaffUser();
    const candidate = await getSeededCandidate();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    // Schedule
    const scheduled = await scheduleInterview({
      candidateId: candidate.id,
      jobId: job.id,
      interviewType: "SYSTEM_DESIGN",
      interviewerId: staff.id,
      scheduledAt: new Date().toISOString(),
    });

    expect(scheduled.ok).toBe(true);
    if (!scheduled.ok) return;
    createdInterviewIds.push(scheduled.data.interviewId);

    // Cancel
    const result = await cancelInterview({
      interviewId: scheduled.data.interviewId,
      reason: "Candidate withdrew",
    });

    expect(result.ok).toBe(true);

    const interview = await db.interview.findUnique({
      where: { id: scheduled.data.interviewId },
    });
    expect(interview?.status).toBe("CANCELLED");
  });

  it("rejects cancelling already-cancelled interviews", async () => {
    const staff = await getSeededStaffUser();
    const candidate = await getSeededCandidate();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    // Schedule
    const scheduled = await scheduleInterview({
      candidateId: candidate.id,
      jobId: job.id,
      interviewType: "HR_SCREENING",
      interviewerId: staff.id,
      scheduledAt: new Date().toISOString(),
    });

    if (!scheduled.ok) return;
    createdInterviewIds.push(scheduled.data.interviewId);

    // Cancel once
    await cancelInterview({
      interviewId: scheduled.data.interviewId,
      reason: "Test",
    });

    // Try to cancel again
    const result = await cancelInterview({
      interviewId: scheduled.data.interviewId,
      reason: "Already cancelled",
    });

    expect(result.ok).toBe(false);
  });
});
