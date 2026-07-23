import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { getSeededStaffUser, sessionForUser } from "./helpers/seed-refs";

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

const { createJob } = await import("@/server/actions/jobs");

const createdJobIds: string[] = [];

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entityId: { in: createdJobIds } } });
  await db.job.deleteMany({ where: { id: { in: createdJobIds } } });
});

describe("createJob action", () => {
  it("rejects when there is no session", async () => {
    setSession(null);
    const result = await createJob({
      title: "Should Not Be Created",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "x",
      openings: 1,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects when the session lacks job:create", async () => {
    setSession({ user: { id: "u1", permissions: ["job:view"] } });
    const result = await createJob({
      title: "Should Not Be Created Either",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "x",
      openings: 1,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects invalid field-level input even with a valid session", async () => {
    const staff = await getSeededStaffUser();
    setSession(sessionForUser(staff));

    const result = await createJob({
      title: "",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "x",
      openings: 1,
    });
    expect(result.ok).toBe(false);
  });

  it("creates a real job row and an audit log entry when authorised", async () => {
    const staff = await getSeededStaffUser();
    setSession(sessionForUser(staff));

    const uniqueTitle = `Test Job ${Date.now()}`;
    const result = await createJob({
      title: uniqueTitle,
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "A role created by an automated test.",
      openings: 2,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    createdJobIds.push(result.data.id);

    const job = await db.job.findUniqueOrThrow({ where: { id: result.data.id } });
    expect(job.title).toBe(uniqueTitle);
    expect(job.openings).toBe(2);

    const auditEntry = await db.auditLog.findFirst({
      where: { action: "job.create", entityId: result.data.id },
    });
    expect(auditEntry).not.toBeNull();
    expect(auditEntry?.actorId).toBe(staff.id);
  });
});
