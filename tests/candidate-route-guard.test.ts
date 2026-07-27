import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { createInterviewSessionToken } from "@/server/candidate-session";
import { evaluateCandidateSession } from "@/server/candidate-route-guard";
import { getSeededJob } from "./helpers/seed-refs";

/**
 * evaluateCandidateSession is the pure (no cookies()/redirect()) core of the
 * page-level guard applied to the candidate lobby, system-check, session,
 * and completion routes. It never trusts a URL/UID/interviewId supplied by
 * the caller — the interview identity comes only from the signed session
 * token itself, and the token is then checked against the interview's
 * CURRENT database state (revoked UID, cancelled/expired/completed status).
 */

const createdCandidateIds: string[] = [];
const createdInterviewIds: string[] = [];
const createdUidIds: string[] = [];

type Fixture = {
  interviewStatus?: "NOT_SCHEDULED" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "EXPIRED";
  uidRevoked?: boolean;
  deviceCheckCompletedAt?: Date | null;
};

async function createInterviewWithSession(fixture: Fixture = {}) {
  const job = await getSeededJob();
  const candidate = await db.candidate.create({
    data: {
      organizationId: job.organizationId,
      fullName: "Route Guard Test Candidate",
      email: `route-guard-test-${crypto.randomUUID()}@example.com`,
      skills: [],
    },
  });
  createdCandidateIds.push(candidate.id);

  const application = await db.candidateJobApplication.create({
    data: { candidateId: candidate.id, jobId: job.id },
  });

  const interview = await db.interview.create({
    data: {
      organizationId: job.organizationId,
      applicationId: application.id,
      type: "TECHNICAL",
      status: fixture.interviewStatus ?? "SCHEDULED",
      deviceCheckCompletedAt: fixture.deviceCheckCompletedAt ?? null,
    },
  });
  createdInterviewIds.push(interview.id);

  const uid = `ENF-INT-2029-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const uidRecord = await db.interviewUID.create({
    data: {
      interviewId: interview.id,
      uid,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      revoked: fixture.uidRevoked ?? false,
    },
  });
  createdUidIds.push(uidRecord.id);

  const { token } = createInterviewSessionToken(interview.id);

  return { interview, uidRecord, token };
}

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await db.interviewUID.deleteMany({ where: { id: { in: createdUidIds } } });
  await db.interview.deleteMany({ where: { id: { in: createdInterviewIds } } });
  await db.candidateJobApplication.deleteMany({ where: { candidateId: { in: createdCandidateIds } } });
  await db.candidate.deleteMany({ where: { id: { in: createdCandidateIds } } });
});

describe("evaluateCandidateSession", () => {
  it("rejects a missing session", async () => {
    const result = await evaluateCandidateSession(undefined);
    expect(result.ok).toBe(false);
  });

  it("rejects an expired session token", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const { token } = await createInterviewWithSession();

    vi.setSystemTime(new Date("2026-01-01T02:00:01Z")); // just past the 2-hour TTL
    const result = await evaluateCandidateSession(token);
    expect(result.ok).toBe(false);
  });

  it("rejects a tampered session token", async () => {
    const { token } = await createInterviewWithSession();
    const [payload] = token.split(".");
    const tampered = `${payload}.forged-signature`;

    const result = await evaluateCandidateSession(tampered);
    expect(result.ok).toBe(false);
  });

  it("scopes a session to its exact interview — never resolves to a different interview's record", async () => {
    const a = await createInterviewWithSession();
    const b = await createInterviewWithSession({ interviewStatus: "CANCELLED" });

    const result = await evaluateCandidateSession(a.token);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.interviewId).toBe(a.interview.id);
    expect(result.interviewId).not.toBe(b.interview.id);
  });

  it("rejects a session for a revoked interview UID", async () => {
    const { token } = await createInterviewWithSession({ uidRevoked: true });
    const result = await evaluateCandidateSession(token);
    expect(result.ok).toBe(false);
  });

  it("rejects a session for a cancelled interview", async () => {
    const { token } = await createInterviewWithSession({ interviewStatus: "CANCELLED" });
    const result = await evaluateCandidateSession(token);
    expect(result.ok).toBe(false);
  });

  it("rejects a session for an expired interview", async () => {
    const { token } = await createInterviewWithSession({ interviewStatus: "EXPIRED" });
    const result = await evaluateCandidateSession(token);
    expect(result.ok).toBe(false);
  });

  it("accepts a valid session for a normally scheduled interview", async () => {
    const { token, interview } = await createInterviewWithSession({ interviewStatus: "SCHEDULED" });
    const result = await evaluateCandidateSession(token);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.interviewId).toBe(interview.id);
  });

  describe("completion page access rules", () => {
    it("rejects a COMPLETED interview by default (lobby/system-check/session behavior)", async () => {
      const { token } = await createInterviewWithSession({ interviewStatus: "COMPLETED" });
      const result = await evaluateCandidateSession(token);
      expect(result.ok).toBe(false);
    });

    it("accepts a COMPLETED interview when allowCompleted is set (completion page behavior)", async () => {
      const { token, interview } = await createInterviewWithSession({ interviewStatus: "COMPLETED" });
      const result = await evaluateCandidateSession(token, { allowCompleted: true });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.interviewId).toBe(interview.id);
    });

    it("still rejects a cancelled interview even with allowCompleted set", async () => {
      const { token } = await createInterviewWithSession({ interviewStatus: "CANCELLED" });
      const result = await evaluateCandidateSession(token, { allowCompleted: true });
      expect(result.ok).toBe(false);
    });

    it("still rejects a revoked UID even with allowCompleted set", async () => {
      const { token } = await createInterviewWithSession({
        interviewStatus: "COMPLETED",
        uidRevoked: true,
      });
      const result = await evaluateCandidateSession(token, { allowCompleted: true });
      expect(result.ok).toBe(false);
    });
  });

  describe("device-check requirement (lobby/session routes)", () => {
    it("blocks access when device check is not completed but requireDeviceCheck is true", async () => {
      const { token } = await createInterviewWithSession({
        deviceCheckCompletedAt: null,
      });
      const result = await evaluateCandidateSession(token, { requireDeviceCheck: true });
      expect(result.ok).toBe(false);
    });

    it("allows access when device check is completed and requireDeviceCheck is true", async () => {
      const { token, interview } = await createInterviewWithSession({
        deviceCheckCompletedAt: new Date(),
      });
      const result = await evaluateCandidateSession(token, { requireDeviceCheck: true });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.interviewId).toBe(interview.id);
    });

    it("allows access to system-check without device check (requireDeviceCheck defaults to false)", async () => {
      const { token, interview } = await createInterviewWithSession({
        deviceCheckCompletedAt: null,
      });
      const result = await evaluateCandidateSession(token, { requireDeviceCheck: false });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.interviewId).toBe(interview.id);
    });

    it("still rejects cancelled interviews even with requireDeviceCheck set", async () => {
      const { token } = await createInterviewWithSession({
        interviewStatus: "CANCELLED",
        deviceCheckCompletedAt: new Date(),
      });
      const result = await evaluateCandidateSession(token, { requireDeviceCheck: true });
      expect(result.ok).toBe(false);
    });
  });
});
