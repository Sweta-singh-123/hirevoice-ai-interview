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
