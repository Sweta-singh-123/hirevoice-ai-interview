"use server";

import { randomUUID } from "crypto";
import { writeAuditLog } from "@/server/audit";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { RecordNotFoundError } from "@/server/org-scope";
import { saveHumanDecisionSchema } from "@/server/validation/decision";

// The AI never produces a Hire/Reject decision — only the 5 advisory
// recommendation labels stored on Evaluation.aiRecommendation. This is the
// only place a hiring decision is written, and it always requires an
// authorised, authenticated human reviewer's session.
export async function saveHumanDecision(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.DECISION_SAVE);

    const parsed = saveHumanDecisionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid decision." };
    }
    const data = parsed.data;
    const correlationId = randomUUID();

    // The evaluationId came from the browser — it must resolve to an
    // evaluation whose interview belongs to the caller's own organization
    // before any decision is recorded against it.
    const evaluation = await db.evaluation.findFirst({
      where: { id: data.evaluationId, interview: { organizationId } },
    });
    if (!evaluation) {
      throw new RecordNotFoundError("evaluation");
    }

    const decision = await db.$transaction(async (tx) => {
      const created = await tx.humanDecision.create({
        data: {
          evaluationId: data.evaluationId,
          reviewerId: session.user.id,
          decision: data.decision,
          rationale: data.rationale,
          isOverride: data.isOverride,
          overrideReason: data.overrideReason,
        },
      });

      await tx.evaluation.update({
        where: { id: data.evaluationId },
        data: { humanReviewStatus: "REVIEWED" },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: data.isOverride ? "decision.override" : "decision.save",
        entityType: "Evaluation",
        entityId: data.evaluationId,
        newValue: { decision: data.decision, isOverride: data.isOverride },
        correlationId,
      });

      return created;
    });

    return { ok: true, data: { id: decision.id } };
  } catch (error) {
    return toActionError(error);
  }
}
