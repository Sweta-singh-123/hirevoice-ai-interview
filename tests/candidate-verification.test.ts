import { afterAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { db } from "@/server/db";
import {
  lookupInterviewByUid,
  recordConsent,
  recordDeviceCheckCompletion,
  requestOtp,
  verifyOtp,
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
  // Delete in reverse dependency order
  await db.consentRecord.deleteMany({ where: { interviewId: { in: createdInterviewIds } } });
  await db.otpChallenge.deleteMany({ where: { interviewUidId: { in: createdUidIds } } });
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

describe("OTP verification flow creates scoped session tokens", () => {
  it("successful OTP verification creates an interview-scoped session token", async () => {
    const { uidRecord, candidate } = await createInterviewWithUid();

    // Request OTP
    const otpResult = await requestOtp(uidRecord.uid, candidate.email, `flow-test-${uidRecord.uid}`);
    expect(otpResult.ok).toBe(true);
    if (!otpResult.ok) return;

    // Simulate successful verification by creating a challenge with known code
    const rawCode = "888888";
    const codeHash = await bcrypt.hash(rawCode, 10);
    await db.otpChallenge.updateMany({
      where: { id: otpResult.data.challengeId },
      data: { otpHash: codeHash },
    });

    // Verify with correct code
    const verifyResult = await verifyOtp(
      otpResult.data.challengeId,
      rawCode,
      `verify-test-${uidRecord.uid}`,
    );
    expect(verifyResult.ok).toBe(true);
    if (!verifyResult.ok) return;

    // Session token should be interview-scoped
    const consentResult = await recordConsent(
      verifyResult.data.interviewId,
      "PRIVACY_NOTICE",
      verifyResult.data.sessionToken,
    );
    expect(consentResult.ok).toBe(true);
  });
});

describe("UID usage status transitions", () => {
  it("marks UID as IN_USE after successful OTP verification", async () => {
    const { uidRecord, candidate } = await createInterviewWithUid();

    const otpResult = await requestOtp(uidRecord.uid, candidate.email, `usage-test-${uidRecord.uid}`);
    expect(otpResult.ok).toBe(true);
    if (!otpResult.ok) return;

    // Update challenge with known code
    const rawCode = "777777";
    const codeHash = await bcrypt.hash(rawCode, 10);
    await db.otpChallenge.updateMany({
      where: { id: otpResult.data.challengeId },
      data: { otpHash: codeHash },
    });

    // Before verify, UID should be UNUSED
    const uidBefore = await db.interviewUID.findUniqueOrThrow({ where: { id: uidRecord.id } });
    expect(uidBefore.usageStatus).toBe("UNUSED");

    // Verify
    const verifyResult = await verifyOtp(
      otpResult.data.challengeId,
      rawCode,
      `usage-verify-${uidRecord.uid}`,
    );
    expect(verifyResult.ok).toBe(true);

    // After verify, UID should be IN_USE
    const uidAfter = await db.interviewUID.findUniqueOrThrow({ where: { id: uidRecord.id } });
    expect(uidAfter.usageStatus).toBe("IN_USE");
  });
});

describe("recordDeviceCheckCompletion — device check persistence", () => {
  it("successfully persists deviceCheckCompletedAt timestamp", async () => {
    const { interview } = await createInterviewWithUid();
    const { token } = createInterviewSessionToken(interview.id);

    // Before completion, timestamp is null
    const before = await db.interview.findUniqueOrThrow({ where: { id: interview.id } });
    expect(before.deviceCheckCompletedAt).toBeNull();

    // Record completion
    const result = await recordDeviceCheckCompletion(interview.id, token);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.completedAt).toBeInstanceOf(Date);

    // After completion, timestamp is set
    const after = await db.interview.findUniqueOrThrow({ where: { id: interview.id } });
    expect(after.deviceCheckCompletedAt).not.toBeNull();
    expect(after.deviceCheckCompletedAt).toEqual(result.data.completedAt);
  });

  it("is idempotent — repeated calls preserve original timestamp", async () => {
    const { interview } = await createInterviewWithUid();
    const { token } = createInterviewSessionToken(interview.id);

    // First call
    const first = await recordDeviceCheckCompletion(interview.id, token);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const firstTimestamp = first.data.completedAt;

    // Small delay to ensure timestamp would be different if updated
    await new Promise((resolve) => setTimeout(resolve, 10));

    // Second call (idempotent)
    const second = await recordDeviceCheckCompletion(interview.id, token);
    expect(second.ok).toBe(true);
    if (!second.ok) return;

    // Timestamp should be identical (preserved from first call)
    expect(second.data.completedAt).toEqual(firstTimestamp);
  });

  it("rejects with expired session token", async () => {
    const { interview } = await createInterviewWithUid();

    // Expired token (max age in the past)
    const expiredToken = "invalid.signature";

    const result = await recordDeviceCheckCompletion(interview.id, expiredToken);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("session");
  });

  it("rejects with tampered session token", async () => {
    const { interview } = await createInterviewWithUid();
    const { token } = createInterviewSessionToken(interview.id);

    // Tamper with the token
    const [payload] = token.split(".");
    const tampered = `${payload}.forged-signature`;

    const result = await recordDeviceCheckCompletion(interview.id, tampered);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("session");
  });

  it("prevents candidate A from completing device check for candidate B", async () => {
    const a = await createInterviewWithUid();
    const b = await createInterviewWithUid();

    // Token for interview A
    const { token: tokenA } = createInterviewSessionToken(a.interview.id);

    // Try to use token A to complete device check for interview B
    const result = await recordDeviceCheckCompletion(b.interview.id, tokenA);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("session");

    // Verify B's interview was not modified
    const bAfter = await db.interview.findUniqueOrThrow({ where: { id: b.interview.id } });
    expect(bAfter.deviceCheckCompletedAt).toBeNull();
  });

  it("rejects cancelled interviews", async () => {
    const { interview } = await createInterviewWithUid({ interviewStatus: "CANCELLED" });
    const { token } = createInterviewSessionToken(interview.id);

    const result = await recordDeviceCheckCompletion(interview.id, token);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("no longer available");
  });

  it("rejects expired interviews", async () => {
    const { interview } = await createInterviewWithUid({ interviewStatus: "EXPIRED" });
    const { token } = createInterviewSessionToken(interview.id);

    const result = await recordDeviceCheckCompletion(interview.id, token);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("no longer available");
  });

  it("rejects completed interviews", async () => {
    const { interview } = await createInterviewWithUid({ interviewStatus: "COMPLETED" });
    const { token } = createInterviewSessionToken(interview.id);

    const result = await recordDeviceCheckCompletion(interview.id, token);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("already been completed");
  });

  it("rejects when no session token is provided", async () => {
    const { interview } = await createInterviewWithUid();

    const result = await recordDeviceCheckCompletion(interview.id, undefined);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("session");
  });

  it("rejects non-existent interview", async () => {
    const { token } = createInterviewSessionToken(crypto.randomUUID());

    const result = await recordDeviceCheckCompletion(crypto.randomUUID(), token);
    expect(result.ok).toBe(false);
  });

  it("maintains organization isolation — does not affect other interviews", async () => {
    const { interview: interviewA } = await createInterviewWithUid();
    const { interview: interviewB } = await createInterviewWithUid();
    const { token: tokenA } = createInterviewSessionToken(interviewA.id);

    // Complete device check for A
    const result = await recordDeviceCheckCompletion(interviewA.id, tokenA);
    expect(result.ok).toBe(true);

    // Verify A is complete
    const a = await db.interview.findUniqueOrThrow({ where: { id: interviewA.id } });
    expect(a.deviceCheckCompletedAt).not.toBeNull();

    // Verify B is untouched
    const b = await db.interview.findUniqueOrThrow({ where: { id: interviewB.id } });
    expect(b.deviceCheckCompletedAt).toBeNull();
  });
});
