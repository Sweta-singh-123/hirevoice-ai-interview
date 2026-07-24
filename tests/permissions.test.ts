import { describe, expect, it, vi } from "vitest";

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

const { requireStaffSession, UnauthorizedError, ForbiddenError } = await import(
  "@/server/permissions"
);
const { ALL_PERMISSIONS, ROLE_PERMISSIONS } = await import("@/server/permission-map");

describe("requireStaffSession", () => {
  it("throws UnauthorizedError when there is no session", async () => {
    setSession(null);
    await expect(requireStaffSession()).rejects.toThrow(UnauthorizedError);
  });

  it("throws ForbiddenError when the session lacks the required permission", async () => {
    setSession({
      user: { id: "u1", permissions: ["job:view"] },
    });
    await expect(requireStaffSession("job:create")).rejects.toThrow(ForbiddenError);
  });

  it("succeeds when the session has the required permission", async () => {
    setSession({
      user: { id: "u1", permissions: ["job:create", "job:view"] },
    });
    const session = await requireStaffSession("job:create");
    expect(session.user.id).toBe("u1");
  });

  it("succeeds with no permission argument as long as a session exists", async () => {
    setSession({ user: { id: "u1", permissions: [] } });
    const session = await requireStaffSession();
    expect(session.user.id).toBe("u1");
  });

  it("never trusts a client-shaped permission array embedded on the session object itself for a *different* key than what's checked", async () => {
    // Simulates a tampered/forged session claiming an unrelated permission —
    // requireStaffSession must still reject the specific permission it was
    // asked to check.
    setSession({ user: { id: "attacker", permissions: ["candidate:view"] } });
    await expect(requireStaffSession("decision:save")).rejects.toThrow(ForbiddenError);
  });
});

describe("Role permission matrix", () => {
  // For every real role, and every permission key that exists, confirm
  // requireStaffSession grants exactly the permissions ROLE_PERMISSIONS
  // says that role has — no more, no less. This is the single source of
  // truth both prisma/seed.ts and the server actions rely on, so a change
  // to ROLE_PERMISSIONS is immediately reflected here without editing tests.
  for (const [roleName, grantedPermissions] of Object.entries(ROLE_PERMISSIONS)) {
    describe(roleName, () => {
      for (const permissionKey of ALL_PERMISSIONS) {
        const shouldBeGranted = grantedPermissions.includes(permissionKey);

        it(`${shouldBeGranted ? "grants" : "denies"} "${permissionKey}"`, async () => {
          setSession({ user: { id: `${roleName}-test-user`, permissions: grantedPermissions } });

          if (shouldBeGranted) {
            await expect(requireStaffSession(permissionKey)).resolves.toBeDefined();
          } else {
            await expect(requireStaffSession(permissionKey)).rejects.toThrow(ForbiddenError);
          }
        });
      }
    });
  }

  it("an unauthorised (unauthenticated) caller is denied every permission", async () => {
    setSession(null);
    for (const permissionKey of ALL_PERMISSIONS) {
      await expect(requireStaffSession(permissionKey)).rejects.toThrow(UnauthorizedError);
    }
  });
});
