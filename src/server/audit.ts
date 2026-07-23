import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

type PrismaClientLike = Pick<Prisma.TransactionClient, "auditLog">;

export type AppendAuditLogInput = {
  organizationId?: string | null;
  actorId?: string | null;
  actorLabel?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
  previousValue?: Prisma.InputJsonValue;
  newValue?: Prisma.InputJsonValue;
  correlationId?: string;
  outcome?: "SUCCESS" | "FAILURE";
  failureReason?: string;
};

function buildData(input: AppendAuditLogInput) {
  return {
    organizationId: input.organizationId ?? null,
    actorId: input.actorId ?? null,
    actorLabel: input.actorLabel ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    metadata: input.metadata,
    previousValue: input.previousValue,
    newValue: input.newValue,
    correlationId: input.correlationId,
    outcome: input.outcome ?? "SUCCESS",
    failureReason: input.failureReason,
  };
}

/**
 * Best-effort audit write: catches and logs its own errors rather than
 * throwing. Use this for standalone events that aren't part of a larger
 * business transaction (auth login/logout, candidate verification steps) —
 * a logging hiccup there shouldn't block someone from signing in or
 * verifying their interview access.
 */
export async function appendAuditLog(input: AppendAuditLogInput): Promise<void> {
  try {
    await db.auditLog.create({ data: buildData(input) });
  } catch (error) {
    console.error("[audit] failed to append audit log entry", input.action, error);
  }
}

/**
 * Strict audit write for use *inside* a `db.$transaction(async (tx) => ...)`
 * block, passing `tx` as the client. Deliberately does NOT catch errors —
 * if the audit write fails, it must roll back the rest of the transaction
 * with it, so a mutation can never succeed without a corresponding audit
 * trail.
 */
export async function writeAuditLog(
  client: PrismaClientLike,
  input: AppendAuditLogInput,
): Promise<void> {
  await client.auditLog.create({ data: buildData(input) });
}
