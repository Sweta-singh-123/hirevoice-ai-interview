import { afterAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { db } from "@/server/db";
import { requestOtp, verifyOtp } from "@/server/candidate-verification";
import { getSeededCandidate, getSeededInterview } from "./helpers/seed-refs";

const createdUidIds: string[] = [];
const createdInterviewIds: string[] = [];

async function createThrowawayUid() {
  const seededInterview = await getSeededInterview();
  // Status is deliberately COMPLETED — not one of scheduleInterview's
  // "active" statuses (so this fixture doesn't trip its idempotency guard
  // when this suite runs alongside tests/interviews.test.ts), and not
  // CANCELLED/EXPIRED either (candidate-verification's UID resolution
  // rejects those, which would break the OTP tests themselves).
  const interview = await db.interview.create({
    data: {
      organizationId: seededInterview.organizationId,
      applicationId: seededInterview.applicationId,
      type: "TECHNICAL",
      status: "COMPLETED",
    },
  });
  createdInterviewIds.push(interview.id);

  const uidValue = `ENF-INT-2027-OTP${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const uidRecord = await db.interviewUID.create({
    data: {
      interviewId: interview.id,
      uid: uidValue,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  createdUidIds.push(uidRecord.id);

  return { uidValue, uidRecordId: uidRecord.id };
}

afterAll(async () => {
  await db.otpChallenge.deleteMany({ where: { interviewUidId: { in: createdUidIds } } });
  await db.interviewUID.deleteMany({ where: { id: { in: createdUidIds } } });
  await db.interview.deleteMany({ where: { id: { in: createdInterviewIds } } });
});

describe("OTP hashing", () => {
  it("requestOtp never stores the plaintext code — only a bcrypt hash", async () => {
    const candidate = await getSeededCandidate();
    const { uidValue } = await createThrowawayUid();

    const result = await requestOtp(uidValue, candidate.email, "test-otp-hash");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const challenge = await db.otpChallenge.findUniqueOrThrow({
      where: { id: result.data.challengeId },
    });

    // otpHash must look like a bcrypt hash, never a 6-digit plaintext code.
    expect(challenge.otpHash).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(challenge.otpHash).not.toMatch(/^\d{6}$/);
  });

  it("rejects an email that does not match the interview's candidate (UID alone is not enough)", async () => {
    const { uidValue } = await createThrowawayUid();

    const result = await requestOtp(uidValue, "someone-else@example.com", "test-otp-mismatch");
    expect(result.ok).toBe(false);
  });
});

describe("OTP expiration", () => {
  it("verifyOtp rejects a code once the challenge has expired", async () => {
    const { uidRecordId } = await createThrowawayUid();

    const codeHash = await bcrypt.hash("123456", 10);
    const challenge = await db.otpChallenge.create({
      data: {
        interviewUidId: uidRecordId,
        email: "test@example.com",
        otpHash: codeHash,
        expiresAt: new Date(Date.now() - 1000), // already expired
      },
    });

    const result = await verifyOtp(challenge.id, "123456", "test-otp-expired");
    expect(result.ok).toBe(false);
  });
});

describe("OTP attempt limiting", () => {
  it("verifyOtp rejects further attempts once maxAttempts is reached", async () => {
    const { uidRecordId } = await createThrowawayUid();

    const codeHash = await bcrypt.hash("123456", 10);
    const challenge = await db.otpChallenge.create({
      data: {
        interviewUidId: uidRecordId,
        email: "test@example.com",
        otpHash: codeHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        maxAttempts: 2,
      },
    });

    const wrong1 = await verifyOtp(challenge.id, "000000", `attempt-1-${challenge.id}`);
    expect(wrong1.ok).toBe(false);

    const wrong2 = await verifyOtp(challenge.id, "111111", `attempt-2-${challenge.id}`);
    expect(wrong2.ok).toBe(false);

    // Third attempt should be blocked by the attempt limit even with the
    // correct code, since attempts already reached maxAttempts (2).
    const thirdWithCorrectCode = await verifyOtp(
      challenge.id,
      "123456",
      `attempt-3-${challenge.id}`,
    );
    expect(thirdWithCorrectCode.ok).toBe(false);

    const finalState = await db.otpChallenge.findUniqueOrThrow({ where: { id: challenge.id } });
    expect(finalState.attempts).toBeGreaterThanOrEqual(2);
  });

  it("verifyOtp succeeds with the correct code within the attempt limit", async () => {
    const { uidRecordId } = await createThrowawayUid();
    const rawCode = "654321";
    const codeHash = await bcrypt.hash(rawCode, 10);

    const challenge = await db.otpChallenge.create({
      data: {
        interviewUidId: uidRecordId,
        email: "test@example.com",
        otpHash: codeHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const result = await verifyOtp(challenge.id, rawCode, `success-${challenge.id}`);
    expect(result.ok).toBe(true);

    const consumed = await db.otpChallenge.findUniqueOrThrow({ where: { id: challenge.id } });
    expect(consumed.consumedAt).not.toBeNull();

    // A consumed challenge cannot be verified again.
    const secondAttempt = await verifyOtp(challenge.id, rawCode, `replay-${challenge.id}`);
    expect(secondAttempt.ok).toBe(false);
  });
});

describe("OTP rate limiting isolation", () => {
  it("rate limit is isolated by UID — different UIDs do not block each other", async () => {
    const candidate1 = await getSeededCandidate();
    const { uidValue: uid1 } = await createThrowawayUid();

    const candidate2 = await getSeededCandidate();
    const { uidValue: uid2 } = await createThrowawayUid();

    // Candidate 1 makes 3 OTP requests with uid1 (the limit for a 15-min window)
    // The rate limit key must be the UID itself, not varied per request
    for (let i = 0; i < 3; i++) {
      const result = await requestOtp(uid1, candidate1.email, uid1);
      expect(result.ok).toBe(true);
    }

    // Candidate 1 is now blocked by rate limit on 4th request with same uid1
    const blocked1 = await requestOtp(uid1, candidate1.email, uid1);
    expect(blocked1.ok).toBe(false);

    // But a different UID can still request even though the first candidate is blocked
    const candidate2Result = await requestOtp(uid2, candidate2.email, uid2);
    expect(candidate2Result.ok).toBe(true);
  });
});
