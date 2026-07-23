import { afterAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { getSeededEvaluation, getSeededStaffUser, sessionForUser } from "./helpers/seed-refs";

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

const { saveHumanDecision } = await import("@/server/actions/decisions");

const createdDecisionIds: string[] = [];

afterAll(async () => {
  await db.humanDecision.deleteMany({ where: { id: { in: createdDecisionIds } } });
});

describe("saveHumanDecision action", () => {
  it("rejects a decision value outside the 5 allowed options", async () => {
    const staff = await getSeededStaffUser();
    const evaluation = await getSeededEvaluation();
    setSession(sessionForUser(staff));

    const result = await saveHumanDecision({
      evaluationId: evaluation.id,
      decision: "REJECTED_DIRECTLY_BY_AI",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects when unauthenticated (no AI-only path can write a decision)", async () => {
    const evaluation = await getSeededEvaluation();
    setSession(null);

    const result = await saveHumanDecision({
      evaluationId: evaluation.id,
      decision: "ADVANCE_TO_NEXT_ROUND",
    });
    expect(result.ok).toBe(false);
  });

  it("records a real, attributed decision and updates humanReviewStatus to REVIEWED", async () => {
    const staff = await getSeededStaffUser();
    const evaluation = await getSeededEvaluation();
    setSession(sessionForUser(staff));

    const result = await saveHumanDecision({
      evaluationId: evaluation.id,
      decision: "HOLD",
      rationale: "Automated test rationale.",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    createdDecisionIds.push(result.data.id);

    const decision = await db.humanDecision.findUniqueOrThrow({ where: { id: result.data.id } });
    expect(decision.decision).toBe("HOLD");
    expect(decision.reviewerId).toBe(staff.id);
    expect(decision.isOverride).toBe(false);

    const updatedEvaluation = await db.evaluation.findUniqueOrThrow({
      where: { id: evaluation.id },
    });
    expect(updatedEvaluation.humanReviewStatus).toBe("REVIEWED");

    const auditEntry = await db.auditLog.findFirst({
      where: { action: "decision.save", entityId: evaluation.id },
      orderBy: { createdAt: "desc" },
    });
    expect(auditEntry).not.toBeNull();
  });

  it("records a recruiter override distinctly (isOverride: true, audit action decision.override)", async () => {
    const staff = await getSeededStaffUser();
    const evaluation = await getSeededEvaluation();
    setSession(sessionForUser(staff));

    const result = await saveHumanDecision({
      evaluationId: evaluation.id,
      decision: "ADVANCE_TO_NEXT_ROUND",
      isOverride: true,
      overrideReason: "Disagree with AI's evidence characterization.",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    createdDecisionIds.push(result.data.id);

    const decision = await db.humanDecision.findUniqueOrThrow({ where: { id: result.data.id } });
    expect(decision.isOverride).toBe(true);
    expect(decision.overrideReason).toBe("Disagree with AI's evidence characterization.");

    const auditEntry = await db.auditLog.findFirst({
      where: { action: "decision.override", entityId: evaluation.id },
      orderBy: { createdAt: "desc" },
    });
    expect(auditEntry).not.toBeNull();
  });
});
