import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  lookupInterviewByUid,
  recordConsent,
  requestOtp,
} from "@/server/candidate-verification";
import { createInterviewSessionToken } from "@/server/candidate-session";
import { getSeededJob } from "./helpers/seed-refs";

const createdCandidateIds: string[] = [];
const createdInterviewIds: string[] = [];
const createdUidIds: string[] = [];

type Fixture = {
  interviewStatus?: "NOT_SCHEDULED" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "EXPIRED";
  uidRevoked?: boolean;
  uidExpired?: boolean;
  usageStatus?: "UNUSED" | "IN_USE" | "USED" | "EXPIRED" | "REVOKED";
};

async function createInterviewWithUid(fixture: Fixture = {}) {
  const job = await getSeededJob();
  const candidate = await db.candidate.create({
    data: {
      organizationId: job.organizationId,
      fullName: "Verification Test Candidate",
      email: `verify-test-${crypto.randomUUID()}@example.com`,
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
    },
  });
  createdInterviewIds.push(interview.id);

  const uid = `ENF-INT-2028-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const uidRecord = await db.interviewUID.create({
    data: {
      interviewId: interview.id,
      uid,
      expiresAt: fixture.uidExpired
        ? new Date(Date.now() - 60 * 60 * 1000)
        : new Date(Date.now() + 60 * 60 * 1000),
      revoked: fixture.uidRevoked ?? false,
      usageStatus: fixture.usageStatus ?? "UNUSED",
    },
  });
  createdUidIds.push(uidRecord.id);

  return { candidate, interview, uidRecord };
}

afterAll(async () => {
  await db.consentRecord.deleteMany({ where: { interviewId: { in: createdInterviewIds } } });
  await db.interviewUID.deleteMany({ where: { id: { in: createdUidIds } } });
  await db.interview.deleteMany({ where: { id: { in: createdInterviewIds } } });
  await db.candidateJobApplication.deleteMany({ where: { candidateId: { in: createdCandidateIds } } });
  await db.candidate.deleteMany({ where: { id: { in: createdCandidateIds } } });
});

describe("lookupInterviewByUid never reveals which failure mode occurred", () => {
  it("returns the same message for a UID that doesn't exist at all", async () => {
    const result = await lookupInterviewByUid("ENF-INT-2028-NOEXIST", crypto.randomUUID());
    expect(result.ok).toBe(false);
  });

  it("returns the identical message across not-found / revoked / expired / used / cancelled", async () => {
    const nonexistent = await lookupInterviewByUid("ENF-INT-2028-NOPE99", crypto.randomUUID());

    const { uidRecord: revokedUid } = await createInterviewWithUid({ uidRevoked: true });
    const revoked = await lookupInterviewByUid(revokedUid.uid, crypto.randomUUID());

    const { uidRecord: expiredUid } = await createInterviewWithUid({ uidExpired: true });
    const expired = await lookupInterviewByUid(expiredUid.uid, crypto.randomUUID());

    const { uidRecord: usedUid } = await createInterviewWithUid({ usageStatus: "USED" });
    const used = await lookupInterviewByUid(usedUid.uid, crypto.randomUUID());

    const { uidRecord: cancelledUid } = await createInterviewWithUid({ interviewStatus: "CANCELLED" });
    const cancelled = await lookupInterviewByUid(cancelledUid.uid, crypto.randomUUID());

    for (const result of [nonexistent, revoked, expired, used, cancelled]) {
      expect(result.ok).toBe(false);
    }
    if (nonexistent.ok || revoked.ok || expired.ok || used.ok || cancelled.ok) return;

    expect(revoked.error).toBe(nonexistent.error);
    expect(expired.error).toBe(nonexistent.error);
    expect(used.error).toBe(nonexistent.error);
    expect(cancelled.error).toBe(nonexistent.error);
  });

  it("succeeds for a genuinely active UID", async () => {
    const { uidRecord } = await createInterviewWithUid();
    const result = await lookupInterviewByUid(uidRecord.uid, crypto.randomUUID());
    expect(result.ok).toBe(true);
  });
});

describe("requestOtp gives an identical message for an invalid UID and a valid UID with the wrong email", () => {
  it("does not let a caller distinguish 'bad UID' from 'right UID, wrong email'", async () => {
    const invalidUidResult = await requestOtp(
      "ENF-INT-2028-BADUID",
      "someone@example.com",
      "test-req-1",
    );

    const { uidRecord } = await createInterviewWithUid();
    const wrongEmailResult = await requestOtp(uidRecord.uid, "wrong-person@example.com", "test-req-2");

    expect(invalidUidResult.ok).toBe(false);
    expect(wrongEmailResult.ok).toBe(false);
    if (invalidUidResult.ok || wrongEmailResult.ok) return;
    expect(wrongEmailResult.error).toBe(invalidUidResult.error);
  });
});

describe("recordConsent requires a valid, interview-scoped candidate session", () => {
  it("rejects with no session token", async () => {
    const { interview } = await createInterviewWithUid();
    const result = await recordConsent(interview.id, "PRIVACY_NOTICE", undefined);
    expect(result.ok).toBe(false);
  });

  it("rejects a session token issued for a different interview", async () => {
    const { interview: interviewA } = await createInterviewWithUid();
    const { interview: interviewB } = await createInterviewWithUid();
    const { token } = createInterviewSessionToken(interviewB.id);

    const result = await recordConsent(interviewA.id, "PRIVACY_NOTICE", token);
    expect(result.ok).toBe(false);
  });

  it("succeeds with a valid session token scoped to the correct interview, and stores a policy version", async () => {
    const { interview } = await createInterviewWithUid();
    const { token } = createInterviewSessionToken(interview.id);

    const result = await recordConsent(interview.id, "PRIVACY_NOTICE", token);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const record = await db.consentRecord.findUniqueOrThrow({ where: { id: result.data.id } });
    expect(record.policyVersion).toBe("1.0");
  });
});
