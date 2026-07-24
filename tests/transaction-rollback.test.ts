import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { getSeededStaffUser, sessionForUser } from "./helpers/seed-refs";

/**
 * writeAuditLog is deliberately called with the transaction client (`tx`)
 * inside every mutating action's db.$transaction block, and deliberately
 * does not catch its own errors (see src/server/audit.ts) — so that if the
 * audit write ever fails, the rest of the transaction is rolled back with
 * it. A mutation can never succeed without a corresponding audit trail.
 * This test forces writeAuditLog to throw and confirms the "successful"
 * part of the mutation (the Job row) was never actually persisted.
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

vi.mock("@/server/audit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/audit")>();
  return {
    ...actual,
    writeAuditLog: vi.fn(async () => {
      throw new Error("Simulated audit log failure");
    }),
  };
});

const { createJob } = await import("@/server/actions/jobs");

afterAll(async () => {
  await db.job.deleteMany({ where: { title: "Should Be Rolled Back" } });
});

describe("Transaction rollback when audit logging fails", () => {
  it("does not persist the job row when the in-transaction audit write throws", async () => {
    const staff = await getSeededStaffUser();
    setSession(sessionForUser(staff));

    const result = await createJob({
      title: "Should Be Rolled Back",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "x",
      openings: 1,
    });

    expect(result.ok).toBe(false);

    const job = await db.job.findFirst({ where: { title: "Should Be Rolled Back" } });
    expect(job).toBeNull();
  });
});
