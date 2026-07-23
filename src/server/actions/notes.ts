"use server";

import { randomUUID } from "crypto";
import { writeAuditLog } from "@/server/audit";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { RecordNotFoundError } from "@/server/org-scope";
import { saveRecruiterNoteSchema } from "@/server/validation/notes";

export async function saveRecruiterNote(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.NOTE_SAVE);

    const parsed = saveRecruiterNoteSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid note." };
    }
    const data = parsed.data;
    const correlationId = randomUUID();

    // A note attaches to an evaluation or a candidate — whichever id came
    // from the browser must resolve inside the caller's own organization.
    if (data.evaluationId) {
      const evaluation = await db.evaluation.findFirst({
        where: { id: data.evaluationId, interview: { organizationId } },
      });
      if (!evaluation) {
        throw new RecordNotFoundError("evaluation");
      }
    }
    if (data.candidateId) {
      const candidate = await db.candidate.findFirst({
        where: { id: data.candidateId, organizationId },
      });
      if (!candidate) {
        throw new RecordNotFoundError("candidate");
      }
    }

    const note = await db.$transaction(async (tx) => {
      const created = await tx.recruiterNote.create({
        data: {
          authorId: session.user.id,
          evaluationId: data.evaluationId,
          candidateId: data.candidateId,
          text: data.text,
        },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "note.save",
        entityType: data.evaluationId ? "Evaluation" : "Candidate",
        entityId: data.evaluationId ?? data.candidateId ?? created.id,
        correlationId,
      });

      return created;
    });

    return { ok: true, data: { id: note.id } };
  } catch (error) {
    return toActionError(error);
  }
}
