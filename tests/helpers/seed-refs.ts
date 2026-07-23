import { db } from "@/server/db";

/**
 * Looks up known-stable seeded records by their natural keys (email, job
 * title, interview UID) rather than the old mock string ids ("job-1") —
 * every real database id is now a generated UUID (see prisma/seed.ts), so
 * those mock ids no longer exist as primary keys.
 */
export async function getSeededStaffUser() {
  const user = await db.user.findUniqueOrThrow({
    where: { email: "riya.sharma@enfec.example" },
    include: { role: { include: { permissions: true } } },
  });
  return user;
}

export async function getSeededJob() {
  return db.job.findFirstOrThrow({ where: { title: "Senior Frontend Engineer" } });
}

export async function getSeededCandidate() {
  return db.candidate.findUniqueOrThrow({ where: { email: "amara.chen@example.com" } });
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

export function sessionForUser(user: {
  id: string;
  name: string;
  email: string;
  roleId: string;
  role: { name: string; permissions: { key: string }[] };
}) {
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      roleId: user.roleId,
      roleName: user.role.name,
      permissions: user.role.permissions.map((p) => p.key),
    },
    expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
}
