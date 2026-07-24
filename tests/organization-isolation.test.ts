import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { createOrgFixture, sessionForUser } from "./helpers/seed-refs";

/**
 * Proves cross-organization access is blocked at the SERVER ACTION layer
 * (not just that a query scoped by organizationId "would" filter rows).
 * Org A owns real Job/Candidate/Application/Interview/Evaluation rows; every
 * test here authenticates as Org B staff (an "HR Admin" — every permission
 * granted) and confirms Org A's records are unreachable and indistinguishable
 * from records that don't exist at all.
 */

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

const { getCandidateDetails, addCandidate } = await import("@/server/actions/candidates");
const { createJob } = await import("@/server/actions/jobs");
const { scheduleInterview, searchInterviews } = await import("@/server/actions/interviews");
const { saveHumanDecision } = await import("@/server/actions/decisions");
const { saveRecruiterNote } = await import("@/server/actions/notes");

let orgA: Awaited<ReturnType<typeof createOrgFixture>>;
let orgB: Awaited<ReturnType<typeof createOrgFixture>>;
let orgAJobId: string;
let orgACandidateId: string;
let orgAApplicationId: string;
let orgAInterviewId: string;
let orgAEvaluationId: string;

beforeAll(async () => {
  orgA = await createOrgFixture("Isolation Org A");
  orgB = await createOrgFixture("Isolation Org B");

  const job = await db.job.create({
    data: {
      organizationId: orgA.organization.id,
      title: "Org A Confidential Role",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      status: "OPEN",
      description: "x",
      requiredSkills: [],
      preferredSkills: [],
    },
  });
  orgAJobId = job.id;

  const candidate = await db.candidate.create({
    data: {
      organizationId: orgA.organization.id,
      fullName: "Org A Confidential Candidate",
      email: `org-a-candidate-${Date.now()}@example.com`,
      skills: [],
    },
  });
  orgACandidateId = candidate.id;

  const application = await db.candidateJobApplication.create({
    data: { candidateId: candidate.id, jobId: job.id },
  });
  orgAApplicationId = application.id;

  const interview = await db.interview.create({
    data: {
      organizationId: orgA.organization.id,
      applicationId: application.id,
      type: "TECHNICAL",
      status: "COMPLETED",
    },
  });
  orgAInterviewId = interview.id;

  const evaluation = await db.evaluation.create({
    data: {
      interviewId: interview.id,
      aiRecommendation: "RECOMMENDED_FOR_HUMAN_REVIEW",
      completionStatus: "COMPLETED",
    },
  });
  orgAEvaluationId = evaluation.id;
});

afterAll(async () => {
  await db.humanDecision.deleteMany({ where: { evaluationId: orgAEvaluationId } });
  await db.recruiterNote.deleteMany({ where: { candidateId: orgACandidateId } });
  await db.evaluation.deleteMany({ where: { id: orgAEvaluationId } });
  await db.interview.deleteMany({ where: { id: orgAInterviewId } });
  await db.candidateJobApplication.deleteMany({ where: { id: orgAApplicationId } });
  await db.candidate.deleteMany({ where: { id: orgACandidateId } });
  await db.job.deleteMany({ where: { id: orgAJobId } });
  await db.auditLog.deleteMany({
    where: { organizationId: { in: [orgA.organization.id, orgB.organization.id] } },
  });
  await db.user.deleteMany({ where: { id: { in: [orgA.user.id, orgB.user.id] } } });
  await db.organization.deleteMany({ where: { id: { in: [orgA.organization.id, orgB.organization.id] } } });
});

describe("Cross-organization reads are blocked", () => {
  it("getCandidateDetails returns the same not-found error for another org's candidate as for a nonexistent one", async () => {
    setSession(sessionForUser(orgB.user));

    const crossOrgResult = await getCandidateDetails(orgACandidateId);
    expect(crossOrgResult.ok).toBe(false);

    const nonexistentResult = await getCandidateDetails("00000000-0000-4000-8000-000000000000");
    expect(nonexistentResult.ok).toBe(false);

    if (crossOrgResult.ok || nonexistentResult.ok) return;
    // Identical wording is what prevents an attacker from telling "exists in
    // another org" apart from "doesn't exist anywhere".
    expect(crossOrgResult.error).toBe(nonexistentResult.error);
  });

  it("getCandidateDetails succeeds for Org A staff viewing their own candidate", async () => {
    setSession(sessionForUser(orgA.user));
    const result = await getCandidateDetails(orgACandidateId);
    expect(result.ok).toBe(true);
  });

  it("searchInterviews never returns another org's interviews, even matching by candidate name", async () => {
    setSession(sessionForUser(orgB.user));
    const result = await searchInterviews({ query: "Org A Confidential Candidate" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toHaveLength(0);
  });
});

describe("Cross-organization writes are blocked", () => {
  it("addCandidate rejects a jobId belonging to a different organization", async () => {
    setSession(sessionForUser(orgB.user));
    const result = await addCandidate({
      fullName: "Should Not Be Linked",
      email: `cross-org-${Date.now()}@example.com`,
      jobId: orgAJobId,
    });
    expect(result.ok).toBe(false);
  });

  it("createJob rejects a hiringManagerId/recruiterId belonging to a different organization", async () => {
    setSession(sessionForUser(orgB.user));
    const result = await createJob({
      title: "Should Not Be Created",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "x",
      openings: 1,
      hiringManagerId: orgA.user.id,
    });
    expect(result.ok).toBe(false);
  });

  it("scheduleInterview rejects a candidateId/jobId pair belonging to a different organization", async () => {
    setSession(sessionForUser(orgB.user));
    const result = await scheduleInterview({
      candidateId: orgACandidateId,
      jobId: orgAJobId,
      interviewType: "TECHNICAL",
      scheduledAt: new Date().toISOString(),
    });
    expect(result.ok).toBe(false);
  });

  it("saveHumanDecision rejects an evaluationId belonging to a different organization's interview", async () => {
    setSession(sessionForUser(orgB.user));
    const result = await saveHumanDecision({
      evaluationId: orgAEvaluationId,
      decision: "HOLD",
    });
    expect(result.ok).toBe(false);
  });

  it("saveRecruiterNote rejects a candidateId belonging to a different organization", async () => {
    setSession(sessionForUser(orgB.user));
    const result = await saveRecruiterNote({
      candidateId: orgACandidateId,
      text: "Should not be attachable across organizations.",
    });
    expect(result.ok).toBe(false);
  });
});
