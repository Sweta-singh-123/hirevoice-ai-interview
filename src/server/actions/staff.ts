"use server";

import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { writeAuditLog } from "@/server/audit";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { RecordNotFoundError } from "@/server/org-scope";
import { toActionError, type ActionResult } from "@/server/action-result";
import {
  createStaffSchema,
  staffIdSchema,
  staffStatusSchema,
  updateStaffSchema,
} from "@/server/validation/staff";

const PASSWORD_HASH_COST = 10;

async function findStaffOrThrow(id: string, organizationId: string) {
  const existing = await db.user.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
  if (!existing) {
    throw new RecordNotFoundError("staff member");
  }
  return existing;
}

export async function createStaffMember(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.USER_MANAGE);

    const parsed = createStaffSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid staff details." };
    }
    const data = parsed.data;
    const email = data.email.trim().toLowerCase();

    const emailTaken = await db.user.findUnique({ where: { email } });
    if (emailTaken) {
      return { ok: false, error: "A staff member with this email already exists." };
    }

    const role = await db.role.findUnique({ where: { name: data.role } });
    if (!role) {
      return { ok: false, error: "Selected role is not configured. Contact an administrator." };
    }

    const passwordHash = await bcrypt.hash(data.password, PASSWORD_HASH_COST);
    const correlationId = randomUUID();

    const staff = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          organizationId,
          email,
          name: data.fullName,
          passwordHash,
          roleId: role.id,
          isActive: true,
        },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "staff.create",
        entityType: "User",
        entityId: created.id,
        newValue: { name: created.name, email: created.email, roleName: role.name },
        correlationId,
      });

      return created;
    });

    return { ok: true, data: { id: staff.id } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateStaffMember(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.USER_MANAGE);

    const parsed = updateStaffSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid staff details." };
    }
    const data = parsed.data;

    const existing = await findStaffOrThrow(data.id, organizationId);

    let email = existing.email;
    if (data.email) {
      const normalizedEmail = data.email.trim().toLowerCase();
      if (normalizedEmail !== existing.email) {
        const emailTaken = await db.user.findUnique({ where: { email: normalizedEmail } });
        if (emailTaken) {
          return { ok: false, error: "A staff member with this email already exists." };
        }
        email = normalizedEmail;
      }
    }

    let roleId = existing.roleId;
    let roleName: string | undefined;
    if (data.role) {
      const role = await db.role.findUnique({ where: { name: data.role } });
      if (!role) {
        return { ok: false, error: "Selected role is not configured. Contact an administrator." };
      }
      roleId = role.id;
      roleName = role.name;
    }

    const passwordHash = data.password ? await bcrypt.hash(data.password, PASSWORD_HASH_COST) : undefined;
    const correlationId = randomUUID();

    const staff = await db.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: existing.id },
        data: {
          name: data.fullName ?? existing.name,
          email,
          roleId,
          isActive: data.isActive ?? existing.isActive,
          ...(passwordHash ? { passwordHash } : {}),
        },
      });

      // passwordHash is deliberately excluded from both snapshots — never
      // written to the audit trail, even hashed.
      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "staff.update",
        entityType: "User",
        entityId: updated.id,
        previousValue: { name: existing.name, email: existing.email, isActive: existing.isActive },
        newValue: {
          name: updated.name,
          email: updated.email,
          isActive: updated.isActive,
          ...(roleName ? { roleName } : {}),
        },
        correlationId,
      });

      return updated;
    });

    return { ok: true, data: { id: staff.id } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setStaffStatus(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.USER_MANAGE);

    const parsed = staffStatusSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
    }
    const data = parsed.data;

    if (data.id === session.user.id && !data.isActive) {
      return { ok: false, error: "You cannot deactivate your own account." };
    }

    const existing = await findStaffOrThrow(data.id, organizationId);

    const staff = await db.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: existing.id },
        data: { isActive: data.isActive },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: data.isActive ? "staff.activate" : "staff.deactivate",
        entityType: "User",
        entityId: updated.id,
      });

      return updated;
    });

    return { ok: true, data: { id: staff.id } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteStaffMember(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { session, organizationId } = await requireOrgSession(PERMISSIONS.USER_MANAGE);

    const parsed = staffIdSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
    }
    const data = parsed.data;

    if (data.id === session.user.id) {
      return { ok: false, error: "You cannot delete your own account." };
    }

    const existing = await findStaffOrThrow(data.id, organizationId);

    const staff = await db.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: existing.id },
        data: { deletedAt: new Date(), isActive: false },
      });

      await writeAuditLog(tx, {
        organizationId,
        actorId: session.user.id,
        action: "staff.delete",
        entityType: "User",
        entityId: updated.id,
      });

      return updated;
    });

    return { ok: true, data: { id: staff.id } };
  } catch (error) {
    return toActionError(error);
  }
}
