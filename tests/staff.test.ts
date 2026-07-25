import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { createOrgFixture, sessionForUser } from "./helpers/seed-refs";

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

const { createStaffMember, updateStaffMember, setStaffStatus, deleteStaffMember } = await import(
  "@/server/actions/staff"
);

const createdUserIds: string[] = [];
const orgFixtures: Array<Awaited<ReturnType<typeof createOrgFixture>>> = [];

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entityId: { in: createdUserIds } } });
  await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  for (const fixture of orgFixtures) {
    await db.auditLog.deleteMany({ where: { organizationId: fixture.organization.id } });
    await db.user.deleteMany({ where: { id: fixture.user.id } });
    await db.organization.deleteMany({ where: { id: fixture.organization.id } });
  }
});

async function newAdminFixture(namePrefix: string) {
  const fixture = await createOrgFixture(namePrefix);
  orgFixtures.push(fixture);
  return fixture;
}

describe("createStaffMember action", () => {
  it("rejects when there is no session", async () => {
    setSession(null);
    const result = await createStaffMember({
      fullName: "Should Not Be Created",
      email: `no-session-${Date.now()}@example.com`,
      password: "password123",
      role: "Recruiter",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects when the session lacks user:manage", async () => {
    setSession({ user: { id: "u1", permissions: ["job:view"] } });
    const result = await createStaffMember({
      fullName: "Should Not Be Created Either",
      email: `no-permission-${Date.now()}@example.com`,
      password: "password123",
      role: "Recruiter",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a password shorter than 8 characters", async () => {
    const admin = await newAdminFixture("Staff Create Weak Password");
    setSession(sessionForUser(admin.user));

    const result = await createStaffMember({
      fullName: "Weak Password User",
      email: `weak-password-${Date.now()}@example.com`,
      password: "short",
      role: "Recruiter",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a malformed email", async () => {
    const admin = await newAdminFixture("Staff Create Bad Email");
    setSession(sessionForUser(admin.user));

    const result = await createStaffMember({
      fullName: "Bad Email User",
      email: "not-an-email",
      password: "password123",
      role: "Recruiter",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects an invalid role", async () => {
    const admin = await newAdminFixture("Staff Create Bad Role");
    setSession(sessionForUser(admin.user));

    const result = await createStaffMember({
      fullName: "Bad Role User",
      email: `bad-role-${Date.now()}@example.com`,
      password: "password123",
      role: "Superuser",
    });
    expect(result.ok).toBe(false);
  });

  it("creates a real staff user, hashes the password, and writes an audit log entry when authorized", async () => {
    const admin = await newAdminFixture("Staff Create Success");
    setSession(sessionForUser(admin.user));

    const email = `new-staff-${Date.now()}@example.com`;
    const result = await createStaffMember({
      fullName: "New Staff Member",
      email,
      password: "password123",
      role: "Recruiter",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    createdUserIds.push(result.data.id);

    const created = await db.user.findUniqueOrThrow({
      where: { id: result.data.id },
      include: { role: true },
    });
    expect(created.email).toBe(email);
    expect(created.role.name).toBe("Recruiter");
    expect(created.isActive).toBe(true);
    expect(created.passwordHash).not.toBe("password123");
    expect(created.passwordHash).not.toBeNull();

    const auditEntry = await db.auditLog.findFirst({
      where: { action: "staff.create", entityId: created.id },
    });
    expect(auditEntry).not.toBeNull();
    expect(auditEntry?.actorId).toBe(admin.user.id);
    expect(JSON.stringify(auditEntry?.newValue)).not.toContain(created.passwordHash);
  });

  it("rejects a duplicate email", async () => {
    const admin = await newAdminFixture("Staff Create Duplicate");
    setSession(sessionForUser(admin.user));

    const email = `duplicate-${Date.now()}@example.com`;
    const first = await createStaffMember({
      fullName: "First User",
      email,
      password: "password123",
      role: "Recruiter",
    });
    expect(first.ok).toBe(true);
    if (first.ok) createdUserIds.push(first.data.id);

    const second = await createStaffMember({
      fullName: "Second User",
      email,
      password: "password123",
      role: "HR",
    });
    expect(second.ok).toBe(false);
  });
});

describe("updateStaffMember action", () => {
  it("updates fields and writes a before/after audit entry that excludes the password hash", async () => {
    const admin = await newAdminFixture("Staff Update");
    setSession(sessionForUser(admin.user));

    const created = await createStaffMember({
      fullName: "Original Name",
      email: `update-target-${Date.now()}@example.com`,
      password: "password123",
      role: "Recruiter",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    createdUserIds.push(created.data.id);

    const result = await updateStaffMember({
      id: created.data.id,
      fullName: "Updated Name",
      role: "HR",
    });
    expect(result.ok).toBe(true);

    const updated = await db.user.findUniqueOrThrow({
      where: { id: created.data.id },
      include: { role: true },
    });
    expect(updated.name).toBe("Updated Name");
    expect(updated.role.name).toBe("HR");

    const auditEntry = await db.auditLog.findFirst({
      where: { action: "staff.update", entityId: created.data.id },
      orderBy: { createdAt: "desc" },
    });
    expect(auditEntry).not.toBeNull();
    expect(JSON.stringify(auditEntry?.previousValue)).not.toContain("passwordHash");
    expect(JSON.stringify(auditEntry?.newValue)).not.toContain("passwordHash");
  });
});

describe("setStaffStatus / deleteStaffMember self-action guards", () => {
  it("rejects an admin deactivating their own account", async () => {
    const admin = await newAdminFixture("Staff Self Deactivate");
    setSession(sessionForUser(admin.user));

    const result = await setStaffStatus({ id: admin.user.id, isActive: false });
    expect(result.ok).toBe(false);

    const stillActive = await db.user.findUniqueOrThrow({ where: { id: admin.user.id } });
    expect(stillActive.isActive).toBe(true);
  });

  it("rejects an admin deleting their own account", async () => {
    const admin = await newAdminFixture("Staff Self Delete");
    setSession(sessionForUser(admin.user));

    const result = await deleteStaffMember({ id: admin.user.id });
    expect(result.ok).toBe(false);

    const stillPresent = await db.user.findUniqueOrThrow({ where: { id: admin.user.id } });
    expect(stillPresent.deletedAt).toBeNull();
  });
});

describe("cross-organization isolation", () => {
  it("an admin in one org cannot update, deactivate, or delete a staff member in another org", async () => {
    const orgA = await newAdminFixture("Staff Isolation Org A");
    const orgB = await newAdminFixture("Staff Isolation Org B");

    setSession(sessionForUser(orgA.user));
    const created = await createStaffMember({
      fullName: "Org A Staff",
      email: `org-a-staff-${Date.now()}@example.com`,
      password: "password123",
      role: "Recruiter",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    createdUserIds.push(created.data.id);

    setSession(sessionForUser(orgB.user));

    const updateResult = await updateStaffMember({ id: created.data.id, fullName: "Hijacked" });
    expect(updateResult.ok).toBe(false);

    const statusResult = await setStaffStatus({ id: created.data.id, isActive: false });
    expect(statusResult.ok).toBe(false);

    const deleteResult = await deleteStaffMember({ id: created.data.id });
    expect(deleteResult.ok).toBe(false);

    const stillIntact = await db.user.findUniqueOrThrow({ where: { id: created.data.id } });
    expect(stillIntact.name).toBe("Org A Staff");
    expect(stillIntact.isActive).toBe(true);
    expect(stillIntact.deletedAt).toBeNull();
  });
});
