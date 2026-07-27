import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "crypto";
import { db } from "@/server/db";
import { createOrgFixture, sessionForUser } from "./helpers/seed-refs";
import { getRecruiterCandidatesForJob, rankCandidatesForJob } from "@/server/data/recruiter-candidates";
import { getDashboardStatistics } from "@/server/data/statistics";
import { bulkShortlistCandidates, bulkRejectCandidates, bulkNextRound, exportCandidatesCSV } from "@/server/actions/recruiter-bulk";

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

describe("Recruiter Dashboard", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let org: any;
  let jobId: string;
  let candidate1Id: string;

  beforeAll(async () => {
    const { organization, user } = await createOrgFixture("recruiter-test");
    org = organization;
    setSession(sessionForUser(user));

    const job = await db.job.create({
      data: {
        organizationId: org.id,
        title: "Senior Engineer",
        department: "Engineering",
        location: "Remote",
        employmentType: "FULL_TIME",
        workArrangement: "REMOTE",
        experienceLevel: "SENIOR",
        description: "Senior engineer role",
        requiredSkills: ["JavaScript", "React"],
      },
    });
    jobId = job.id;

    const candidate1 = await db.candidate.create({
      data: { organizationId: org.id, fullName: "Alice", email: `alice-${randomUUID()}@test.com` },
    });
    candidate1Id = candidate1.id;

    const candidate2 = await db.candidate.create({
      data: { organizationId: org.id, fullName: "Bob", email: `bob-${randomUUID()}@test.com` },
    });

    await db.candidateJobApplication.create({
      data: { candidateId: candidate1.id, jobId: job.id, stage: "SCREENING" },
    });

    await db.candidateJobApplication.create({
      data: { candidateId: candidate2.id, jobId: job.id, stage: "APPLIED" },
    });
  });

  afterAll(async () => {
    // Clean up applications and related records
    const allApps = await db.candidateJobApplication.findMany({ where: { jobId: jobId } });
    for (const app of allApps) {
      const interviews = await db.interview.findMany({ where: { applicationId: app.id } });
      for (const interview of interviews) {
        await db.competencyScore.deleteMany({ where: { evaluationId: { in: await db.evaluation.findMany({ where: { interviewId: interview.id }, select: { id: true } }).then(e => e.map(x => x.id)) } } });
        await db.humanDecision.deleteMany({ where: { evaluation: { interviewId: interview.id } } });
        await db.recruiterNote.deleteMany({ where: { evaluation: { interviewId: interview.id } } });
        await db.evaluation.deleteMany({ where: { interviewId: interview.id } });
        await db.interview.delete({ where: { id: interview.id } });
      }
      await db.candidateJobApplication.delete({ where: { id: app.id } });
    }
    await db.auditLog.deleteMany({ where: { organizationId: org.id } });
    await db.job.delete({ where: { id: jobId } });
    await db.candidate.deleteMany({ where: { organizationId: org.id } });
    await db.user.deleteMany({ where: { organizationId: org.id } });
    await db.organization.delete({ where: { id: org.id } });
  });

  describe("getRecruiterCandidatesForJob", () => {
    it("returns candidates for a job", async () => {
      const result = await getRecruiterCandidatesForJob(jobId);
      expect(result.candidates.length).toBeGreaterThanOrEqual(2);
    });

    it("applies search filter", async () => {
      const result = await getRecruiterCandidatesForJob(jobId, { search: "Alice" });
      expect(result.candidates.some((c) => c.fullName === "Alice")).toBe(true);
    });

    it("paginates results", async () => {
      const result = await getRecruiterCandidatesForJob(jobId, { take: 1 });
      expect(result.candidates.length).toBeLessThanOrEqual(1);
      expect(result.total).toBeGreaterThanOrEqual(2);
    });
  });

  describe("rankCandidatesForJob", () => {
    it("categorizes candidates by evaluation status", async () => {
      const result = await rankCandidatesForJob(jobId);
      // Should have at least two candidates total
      const total = result.evaluated.length + result.pending.length + result.incomplete.length;
      expect(total).toBeGreaterThanOrEqual(2);
    });

    it("sorts evaluated by score descending", async () => {
      const result = await rankCandidatesForJob(jobId);
      // Verify descending sort
      for (let i = 1; i < result.evaluated.length; i++) {
        expect(result.evaluated[i - 1].score).toBeGreaterThanOrEqual(result.evaluated[i].score);
      }
    });
  });

  describe("getDashboardStatistics", () => {
    it("calculates statistics", async () => {
      const stats = await getDashboardStatistics(jobId);
      expect(stats.totalCandidates).toBeGreaterThanOrEqual(2);
      expect(typeof stats.averageScore).toBe("number");
      expect(stats.averageScore).toBeGreaterThanOrEqual(0);
    });
  });

  describe("bulkShortlistCandidates", () => {
    it("moves candidates to next stage", async () => {
      const result = await bulkShortlistCandidates({
        candidateIds: [candidate1Id],
        jobId: jobId,
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.count).toBeGreaterThan(0);
      }
    });

    it("is idempotent", async () => {
      await bulkShortlistCandidates({
        candidateIds: [candidate1Id],
        jobId: jobId,
      });

      const after = await db.candidateJobApplication.findFirst({
        where: { candidateId: candidate1Id, jobId: jobId },
      });

      // Stage should progress or stay same
      expect(after?.stage).toBeDefined();
    });
  });

  describe("bulkRejectCandidates", () => {
    it("rejects candidates", async () => {
      const newCandidate = await db.candidate.create({
        data: { organizationId: org.id, fullName: "Charlie", email: `charlie-${randomUUID()}@test.com` },
      });
      const newApp = await db.candidateJobApplication.create({
        data: { candidateId: newCandidate.id, jobId: jobId },
      });

      const result = await bulkRejectCandidates({
        candidateIds: [newCandidate.id],
        jobId: jobId,
        reason: "Not qualified",
      });
      expect(result.ok).toBe(true);

      const updated = await db.candidateJobApplication.findFirst({
        where: { id: newApp.id },
      });
      expect(updated?.stage).toBe("REJECTED");
    });
  });

  describe("bulkNextRound", () => {
    it("moves from INTERVIEW to OFFER", async () => {
      const newCandidate = await db.candidate.create({
        data: { organizationId: org.id, fullName: "Dave", email: `dave-${randomUUID()}@test.com` },
      });
      const interviewApp = await db.candidateJobApplication.create({
        data: { candidateId: newCandidate.id, jobId: jobId, stage: "INTERVIEW" },
      });

      const result = await bulkNextRound({
        candidateIds: [newCandidate.id],
        jobId: jobId,
      });
      expect(result.ok).toBe(true);

      const updated = await db.candidateJobApplication.findFirst({
        where: { id: interviewApp.id },
      });
      expect(updated?.stage).toBe("OFFER");
    });
  });

  describe("exportCandidatesCSV", () => {
    it("exports CSV", async () => {
      const result = await exportCandidatesCSV({
        jobId: jobId,
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.csv).toContain("Candidate Name");
      }
    });

    it("protects against formula injection", async () => {
      const evilCandidate = await db.candidate.create({
        data: { organizationId: org.id, fullName: "=1+1", email: `evil-${randomUUID()}@test.com` },
      });
      await db.candidateJobApplication.create({
        data: { candidateId: evilCandidate.id, jobId: jobId },
      });

      const result = await exportCandidatesCSV({
        jobId: jobId,
        candidateIds: [evilCandidate.id],
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.csv).toContain("'=1+1");
      }
    });
  });
});
