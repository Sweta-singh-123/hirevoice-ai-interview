import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { getSeededJob, getSeededStaffUser, sessionForUser } from "./helpers/seed-refs";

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

const { addCandidate } = await import("@/server/actions/candidates");

const createdCandidateIds: string[] = [];

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entityId: { in: createdCandidateIds } } });
  await db.candidateJobApplication.deleteMany({
    where: { candidateId: { in: createdCandidateIds } },
  });
  await db.candidate.deleteMany({ where: { id: { in: createdCandidateIds } } });
});

describe("addCandidate action", () => {
  it("rejects an invalid email even with a valid session", async () => {
    const staff = await getSeededStaffUser();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    const result = await addCandidate({
      fullName: "Test Candidate",
      email: "not-an-email",
      jobId: job.id,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects when unauthenticated", async () => {
    setSession(null);
    const job = await getSeededJob();
    const result = await addCandidate({
      fullName: "Test Candidate",
      email: `test-${Date.now()}@example.com`,
      jobId: job.id,
    });
    expect(result.ok).toBe(false);
  });

  it("creates a candidate + application and logs an audit entry", async () => {
    const staff = await getSeededStaffUser();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    const email = `test-candidate-${Date.now()}@example.com`;
    const result = await addCandidate({
      fullName: "Automated Test Candidate",
      email,
      jobId: job.id,
      skills: ["Testing"],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    createdCandidateIds.push(result.data.candidateId);

    const candidate = await db.candidate.findUniqueOrThrow({
      where: { id: result.data.candidateId },
    });
    expect(candidate.email).toBe(email);

    const application = await db.candidateJobApplication.findUniqueOrThrow({
      where: { id: result.data.applicationId },
    });
    expect(application.jobId).toBe(job.id);
    expect(application.stage).toBe("APPLIED");

    const auditEntry = await db.auditLog.findFirst({
      where: { action: "candidate.create", entityId: result.data.candidateId },
    });
    expect(auditEntry).not.toBeNull();
  });

  it("prevents a duplicate application: re-applying to the SAME job is rejected with a clear message", async () => {
    const staff = await getSeededStaffUser();
    const job = await getSeededJob();
    setSession(sessionForUser(staff));

    const email = `test-reapply-${Date.now()}@example.com`;
    const first = await addCandidate({ fullName: "Reapply Test", email, jobId: job.id });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    createdCandidateIds.push(first.data.candidateId);

    const second = await addCandidate({ fullName: "Reapply Test", email, jobId: job.id });
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toMatch(/already applied/i);
  });
});
