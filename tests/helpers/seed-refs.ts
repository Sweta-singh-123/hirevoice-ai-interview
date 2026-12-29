import { randomUUID } from "crypto";
import { db } from "@/server/db";

/**
 * Looks up known-stable seeded records by their natural keys (email, job
 * title, interview UID) rather than the old mock string ids ("job-1") —
 * every real database id is now a generated UUID (see prisma/seed.ts), so
 * those mock ids no longer exist as primary keys.
 */
export async function getSeededStaffUser() {
  const user = await db.user.findUniqueOrThrow({
    where: { email: "riya.sharma@hirevoice.example" },
    include: { role: { include: { permissions: true } } },
  });
  return user;
}

export async function getSeededJob() {
  return db.job.findFirstOrThrow({ where: { title: "Senior Frontend Engineer" } });
}

export async function getSeededCandidate() {
  return db.candidate.findFirstOrThrow({ where: { email: "amara.chen@example.com" } });
}

export async function getSeededInterview() {
  const uidRecord = await db.interviewUID.findUniqueOrThrow({
    where: { uid: "ENF-INT-2026-A7K9P2" },
  });
  return db.interview.findUniqueOrThrow({
    where: { id: uidRecord.interviewId },
    include: { uid: true },
  });
}

export async function getSeededEvaluation() {
  const interview = await getSeededInterview();
  return db.evaluation.findUniqueOrThrow({ where: { interviewId: interview.id } });
}

/**
 * Creates a brand-new Organization plus one "HR Admin" staff user inside it
 * (HR Admin holds every permission — see prisma/seed.ts / permission-map.ts),
 * so cross-org tests can prove one organization's staff can't read or write
 * another organization's data regardless of how permissive their role is.
 */
export async function createOrgFixture(namePrefix: string) {
  const organization = await db.organization.create({
    data: { name: `${namePrefix} ${randomUUID()}` },
  });
  const role = await db.role.findFirstOrThrow({ where: { name: "HR Admin" } });
  const user = await db.user.create({
    data: {
      organizationId: organization.id,
      email: `${namePrefix.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${randomUUID()}@example.com`,
      name: `${namePrefix} Staff`,
      roleId: role.id,
    },
    include: { role: { include: { permissions: true } } },
  });
  return { organization, user };
}

export function sessionForUser(user: {
  id: string;
  name: string;
  email: string;
  roleId: string;
  organizationId: string;
  role: { name: string; permissions: { key: string }[] };
}) {
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      roleId: user.roleId,
      roleName: user.role.name,
      organizationId: user.organizationId,
      permissions: user.role.permissions.map((p) => p.key),
    },
    expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
}
