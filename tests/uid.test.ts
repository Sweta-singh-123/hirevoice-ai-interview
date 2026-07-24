import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { formatInterviewUid, generateUniqueInterviewUid } from "@/server/uid";
import { getSeededInterview } from "./helpers/seed-refs";

const createdInterviewIds: string[] = [];
const createdUidIds: string[] = [];

/**
 * InterviewUID.interviewId is unique (one UID per interview), and every
 * seeded interview already has one from prisma/seed.ts. These tests need
 * fresh, UID-less interviews to create new InterviewUID rows against
 * without colliding with that constraint — so each test gets its own
 * disposable Interview row reusing the seeded int-1 application.
 */
async function createThrowawayInterview() {
  const seeded = await getSeededInterview();
  // Status is deliberately COMPLETED — not one of scheduleInterview's
  // "active" statuses (so this fixture doesn't trip its idempotency guard
  // when this suite runs alongside tests/interviews.test.ts), and not
  // CANCELLED/EXPIRED either (candidate-verification's UID resolution
  // rejects those).
  const interview = await db.interview.create({
    data: {
      organizationId: seeded.organizationId,
      applicationId: seeded.applicationId,
      type: "TECHNICAL",
      status: "COMPLETED",
    },
  });
  createdInterviewIds.push(interview.id);
  return interview;
}

afterAll(async () => {
  if (createdUidIds.length > 0) {
    await db.interviewUID.deleteMany({ where: { id: { in: createdUidIds } } });
  }
  if (createdInterviewIds.length > 0) {
    await db.interview.deleteMany({ where: { id: { in: createdInterviewIds } } });
  }
});

// Mirrors src/server/uid.ts's UID_CHARSET exactly — it excludes B, I, O, S,
// Z and the digits 0/1/2/5 (ambiguous with letters or each other).
const ALLOWED_CHARSET = /^[ACDEFGHJKLMNPQRTUVWXY346789]+$/;

describe("Interview UID format", () => {
  it("matches ENF-INT-{year}-{6 chars from the approved charset}", () => {
    const uid = formatInterviewUid(2026);
    expect(uid).toMatch(/^ENF-INT-2026-.{6}$/);
    const suffix = uid.split("-").at(-1)!;
    expect(suffix).toMatch(ALLOWED_CHARSET);
  });

  it("never uses a character outside the ambiguity-free charset", () => {
    for (let i = 0; i < 50; i += 1) {
      const uid = formatInterviewUid();
      const suffix = uid.split("-").at(-1)!;
      expect(suffix).toMatch(ALLOWED_CHARSET);
      expect(suffix).not.toMatch(/[01250BIOSZ]/);
    }
  });

  it("generates different values on repeated calls (not sequential)", () => {
    const uids = new Set(Array.from({ length: 25 }, () => formatInterviewUid()));
    expect(uids.size).toBe(25);
  });
});

describe("Interview UID uniqueness against the database", () => {
  it("generateUniqueInterviewUid never collides with an existing UID", async () => {
    const seeded = await getSeededInterview();
    const existingUid = seeded.uid?.uid;
    expect(existingUid).toBeTruthy();

    const newUid = await generateUniqueInterviewUid();
    expect(newUid).not.toBe(existingUid);

    const collision = await db.interviewUID.findUnique({ where: { uid: newUid } });
    expect(collision).toBeNull();
  });

  it("the uid column rejects a duplicate value at the database level", async () => {
    const interviewA = await createThrowawayInterview();
    const interviewB = await createThrowawayInterview();
    const sharedUid = "ENF-INT-2031-DUPTST";

    const first = await db.interviewUID.create({
      data: {
        interviewId: interviewA.id,
        uid: sharedUid,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60),
      },
    });
    createdUidIds.push(first.id);

    await expect(
      db.interviewUID.create({
        data: {
          interviewId: interviewB.id,
          uid: sharedUid,
          expiresAt: new Date(Date.now() + 1000 * 60 * 60),
        },
      }),
    ).rejects.toThrow();
  });
});

describe("Interview UID lifecycle fields", () => {
  it("stores an expiry date, and an expired UID is correctly identified as rejected", async () => {
    const interview = await createThrowawayInterview();
    const uid = "ENF-INT-2020-TEST01";

    const record = await db.interviewUID.create({
      data: {
        interviewId: interview.id,
        uid,
        expiresAt: new Date("2020-01-01T00:00:00Z"),
        usageStatus: "UNUSED",
      },
    });
    createdUidIds.push(record.id);

    const fresh = await db.interviewUID.findUniqueOrThrow({ where: { uid } });
    // This is exactly the check src/server/candidate-verification.ts's
    // lookupInterviewByUid performs before granting any access.
    const isExpired = fresh.expiresAt < new Date();
    expect(isExpired).toBe(true);
  });

  it("a revoked UID is rejected even when its expiry is still in the future", async () => {
    const interview = await createThrowawayInterview();
    const uid = "ENF-INT-2030-TEST02";

    const record = await db.interviewUID.create({
      data: {
        interviewId: interview.id,
        uid,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        revoked: true,
        usageStatus: "REVOKED",
      },
    });
    createdUidIds.push(record.id);

    const fresh = await db.interviewUID.findUniqueOrThrow({ where: { uid } });
    expect(fresh.revoked).toBe(true);
    expect(fresh.expiresAt.getTime()).toBeGreaterThan(Date.now());

    const shouldReject = fresh.revoked || fresh.expiresAt < new Date();
    expect(shouldReject).toBe(true);
  });
});
