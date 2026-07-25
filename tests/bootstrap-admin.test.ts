import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { ensureBootstrapAdmin, resetBootstrapAdminCacheForTests } from "@/server/bootstrap-admin";
import { authorizeStaffCredentials } from "@/server/staff-authorize";

const createdUserIds: string[] = [];

afterEach(() => {
  vi.unstubAllEnvs();
  resetBootstrapAdminCacheForTests();
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entityId: { in: createdUserIds } } });
  await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
});

async function trackAndGet(email: string) {
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  createdUserIds.push(user.id);
  return user;
}

describe("ensureBootstrapAdmin", () => {
  it("creates the bootstrap Admin when no user exists for ADMIN_EMAIL", async () => {
    const email = `bootstrap-new-${Date.now()}@example.com`;
    vi.stubEnv("ADMIN_NAME", "Bootstrap Admin");
    vi.stubEnv("ADMIN_EMAIL", email);
    vi.stubEnv("ADMIN_PASSWORD", "correct-horse-battery-staple");

    await ensureBootstrapAdmin();

    const created = await trackAndGet(email);
    expect(created.name).toBe("Bootstrap Admin");
    expect(created.isActive).toBe(true);
    expect(created.passwordHash).not.toBeNull();
    expect(created.passwordHash).not.toContain("correct-horse-battery-staple");

    const role = await db.role.findUniqueOrThrow({ where: { id: created.roleId } });
    expect(role.name).toBe("HR Admin");
  });

  it("does not create a duplicate when an Admin already exists for ADMIN_EMAIL", async () => {
    const email = `bootstrap-dup-${Date.now()}@example.com`;
    vi.stubEnv("ADMIN_NAME", "Bootstrap Admin");
    vi.stubEnv("ADMIN_EMAIL", email);
    vi.stubEnv("ADMIN_PASSWORD", "correct-horse-battery-staple");

    await ensureBootstrapAdmin();
    const first = await trackAndGet(email);

    resetBootstrapAdminCacheForTests();
    await ensureBootstrapAdmin();

    const all = await db.user.findMany({ where: { email } });
    expect(all).toHaveLength(1);
    expect(all[0]?.id).toBe(first.id);
  });

  it("does not create an Admin when required env vars are missing", async () => {
    vi.stubEnv("ADMIN_NAME", "");
    vi.stubEnv("ADMIN_EMAIL", "");
    vi.stubEnv("ADMIN_PASSWORD", "");

    await expect(ensureBootstrapAdmin()).resolves.toBeUndefined();
  });

  it("is not blocked by an existing inactive HR Admin with a different email", async () => {
    // Regression guard: the old implementation skipped creation whenever
    // *any* "HR Admin"-role user existed, regardless of email. That meant a
    // deactivated/unrelated Admin account could permanently prevent the real
    // ADMIN_EMAIL bootstrap Admin from ever being created. Idempotency must
    // be scoped to "does a user with this exact ADMIN_EMAIL exist", not "does
    // any Admin exist anywhere".
    const hrAdminRole = await db.role.findUniqueOrThrow({ where: { name: "HR Admin" } });
    const organization = await db.organization.findFirstOrThrow({ orderBy: { createdAt: "asc" } });
    const unrelatedEmail = `bootstrap-unrelated-inactive-${Date.now()}@example.com`;
    const unrelated = await db.user.create({
      data: {
        organizationId: organization.id,
        email: unrelatedEmail,
        name: "Unrelated Inactive Admin",
        roleId: hrAdminRole.id,
        isActive: false,
      },
    });
    createdUserIds.push(unrelated.id);

    const email = `bootstrap-inactive-guard-${Date.now()}@example.com`;
    vi.stubEnv("ADMIN_NAME", "Bootstrap Admin");
    vi.stubEnv("ADMIN_EMAIL", email);
    vi.stubEnv("ADMIN_PASSWORD", "correct-horse-battery-staple");

    await ensureBootstrapAdmin();

    const created = await trackAndGet(email);
    expect(created.isActive).toBe(true);
  });
});

describe("login immediately after bootstrap (authorizeStaffCredentials)", () => {
  it("logs in successfully right after the bootstrap Admin is created", async () => {
    const email = `bootstrap-login-${Date.now()}@example.com`;
    const password = "correct-horse-battery-staple";
    vi.stubEnv("ADMIN_NAME", "Bootstrap Admin");
    vi.stubEnv("ADMIN_EMAIL", email);
    vi.stubEnv("ADMIN_PASSWORD", password);

    const result = await authorizeStaffCredentials({ email, password });

    expect(result).not.toBeNull();
    expect(result?.email).toBe(email);
    expect(result?.roleName).toBe("HR Admin");
    if (result) createdUserIds.push(result.id);
  });

  it("rejects an incorrect password", async () => {
    const email = `bootstrap-wrong-pw-${Date.now()}@example.com`;
    vi.stubEnv("ADMIN_NAME", "Bootstrap Admin");
    vi.stubEnv("ADMIN_EMAIL", email);
    vi.stubEnv("ADMIN_PASSWORD", "correct-horse-battery-staple");

    const first = await authorizeStaffCredentials({ email, password: "correct-horse-battery-staple" });
    if (first) createdUserIds.push(first.id);

    const result = await authorizeStaffCredentials({ email, password: "totally-wrong-password" });
    expect(result).toBeNull();
  });

  it("logs in with an email submitted in a different case than ADMIN_EMAIL", async () => {
    const localPart = `bootstrap-case-${Date.now()}`;
    const lowerEmail = `${localPart}@example.com`;
    const password = "correct-horse-battery-staple";
    vi.stubEnv("ADMIN_NAME", "Bootstrap Admin");
    vi.stubEnv("ADMIN_EMAIL", lowerEmail);
    vi.stubEnv("ADMIN_PASSWORD", password);

    // Trigger bootstrap creation first with the lowercase ADMIN_EMAIL.
    await ensureBootstrapAdmin();
    const created = await trackAndGet(lowerEmail);
    expect(created.email).toBe(lowerEmail);

    // Now log in submitting an upper/mixed-case variant of the same email.
    const mixedCaseEmail = `${localPart.toUpperCase()}@EXAMPLE.com`;
    const result = await authorizeStaffCredentials({ email: mixedCaseEmail, password });

    expect(result).not.toBeNull();
    expect(result?.email).toBe(lowerEmail);
  });
});
