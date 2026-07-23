"use server";

import { randomUUID } from "crypto";
import { writeAuditLog } from "@/server/audit";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { toActionError, type ActionResult } from "@/server/action-result";
import { createJobSchema } from "@/server/validation/job";

export async function createJob(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.JOB_CREATE);

    const parsed = createJobSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid job details." };
    }
    const data = parsed.data;
    const correlationId = randomUUID();

    // Defense in depth: a hiring manager/recruiter id submitted from the
    // browser must actually belong to the caller's own organization —
    // never trust that it does just because it looks like a valid UUID.
    const staffIds = [data.hiringManagerId, data.recruiterId].filter(
      (id): id is string => Boolean(id),
    );
    if (staffIds.length > 0) {
      const staffCount = await db.user.count({
        where: { id: { in: staffIds }, organizationId },
      });
      if (staffCount !== staffIds.length) {
        return { ok: false, error: "Selected hiring manager or recruiter is not valid." };
      }
    }

    const job = await db.$transaction(async (tx) => {
      const created = await tx.job.create({
        data: {
          organizationId,
          title: data.title,
          department: data.department,
          location: data.location,
          employmentType: data.employmentType,
          workArrangement: data.workArrangement,
          experienceLevel: data.experienceLevel,
          status: data.status,
          description: data.description,
          requiredSkills: data.requiredSkills,
          preferredSkills: data.preferredSkills,
          responsibilities: data.responsibilities,
          minQualifications: data.minQualifications,
          openings: data.openings,
          hiringManagerId: data.hiringManagerId,
          recruiterId: data.recruiterId,
        },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "job.create",
        entityType: "Job",
        entityId: created.id,
        newValue: { title: created.title, status: created.status },
        correlationId,
      });

      return created;
    });

    return { ok: true, data: { id: job.id } };
  } catch (error) {
    return toActionError(error);
  }
}
