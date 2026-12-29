/**
 * Seeds Postgres with the same fictional records already shown in the mock
 * UI (src/lib/mock-data.ts, src/lib/mock-reports.ts), so a freshly-seeded
 * database looks identical to what's on screen today.
 *
 * Important: every record gets a real Prisma-generated UUID as its primary
 * key (never the mock string ids like "job-1") — those mock ids are only
 * ever used here as lookup keys to wire up foreign keys correctly. Every
 * request into this app validates ids with Zod's strict `.uuid()`, so a
 * non-UUID primary key would make seeded records unusable from the real UI.
 *
 * Run with: npx prisma db seed  (requires a real DATABASE_URL — see .env.example)
 */
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  candidates as mockCandidates,
  interviews as mockInterviews,
  jobs as mockJobs,
} from "../src/lib/mock-data";
import { getReportByInterviewId } from "../src/lib/mock-reports";
import { ALL_PERMISSIONS, ROLE_PERMISSIONS } from "../src/server/permission-map";
import type { RoleName } from "../src/server/permission-map";
import {
  AI_RECOMMENDATION_TO_ENUM,
  CANDIDATE_STAGE_TO_ENUM,
  EMPLOYMENT_TYPE_TO_ENUM,
  EXPERIENCE_LEVEL_TO_ENUM,
  HUMAN_DECISION_TO_ENUM,
  HUMAN_REVIEW_STATUS_TO_ENUM,
  INTERVIEW_STATUS_TO_ENUM,
  INTERVIEW_TYPE_TO_ENUM,
  INVITATION_STATUS_TO_ENUM,
  JOB_STATUS_TO_ENUM,
  WORK_ARRANGEMENT_TO_ENUM,
} from "../src/lib/enum-mappings";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const PERMISSION_DESCRIPTIONS: Record<string, string> = {
  "job:create": "Create job postings",
  "job:update": "Edit existing job postings",
  "job:view": "View job postings",
  "candidate:create": "Add candidates",
  "candidate:view": "View candidate profiles",
  "interview:schedule": "Schedule interviews and generate UIDs",
  "interview:view": "View and search interviews",
  "interview:review": "Review interview transcripts and evidence reports",
  "decision:save": "Record human hiring decisions",
  "note:save": "Add recruiter notes",
  "user:manage": "Manage staff users and role assignments",
  "audit:view": "View the organization's audit log",
};

// Dev-only seed password for every seeded staff user. Never do this in a
// real environment — this exists purely so the Credentials auth flow can be
// exercised locally once a real database is connected.
const DEV_SEED_PASSWORD = "ChangeMe123!";

async function main() {
  console.log("Seeding HireVoice AI Interview Platform database...");

  const organization = await prisma.organization.upsert({
    where: { id: "00000000-0000-0000-0000-000000000001" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      name: "HireVoice",
    },
  });

  const permissions = await Promise.all(
    ALL_PERMISSIONS.map((key) =>
      prisma.permission.upsert({
        where: { key },
        update: { description: PERMISSION_DESCRIPTIONS[key] },
        create: { key, description: PERMISSION_DESCRIPTIONS[key] },
      }),
    ),
  );
  const permissionsByKey = new Map(permissions.map((p) => [p.key, p]));

  const rolesByName = new Map<RoleName, { id: string }>();
  for (const [roleName, permissionKeys] of Object.entries(ROLE_PERMISSIONS) as [
    RoleName,
    string[],
  ][]) {
    const permissionIds = permissionKeys
      .map((key) => permissionsByKey.get(key)?.id)
      .filter((id): id is string => Boolean(id));

    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: { permissions: { set: permissionIds.map((id) => ({ id })) } },
      create: {
        name: roleName,
        description: `${roleName} role for this development seed.`,
        permissions: { connect: permissionIds.map((id) => ({ id })) },
      },
    });
    rolesByName.set(roleName, role);
  }
  const recruiterRole = rolesByName.get("Recruiter")!;

  const staffNames = Array.from(
    new Set([
      ...mockJobs.map((job) => job.recruiter),
      ...mockJobs.map((job) => job.hiringManager),
    ]),
  );

  const passwordHash = await bcrypt.hash(DEV_SEED_PASSWORD, 10);

  // All seeded demo staff use the Recruiter role (a superset of the other
  // roles' permissions) so every existing form/page keeps working exactly
  // as before — Interviewer/Hiring Manager/HR Admin exist as real,
  // differently-scoped roles for tests to assign to their own throwaway
  // users, not because any seeded demo user is downgraded to them.
  const usersByName = new Map<string, { id: string; organizationId: string }>();
  for (const name of staffNames) {
    const email = `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@hirevoice.example`;
    const user = await prisma.user.upsert({
      where: { email },
      update: { name },
      create: {
        organizationId: organization.id,
        email,
        name,
        passwordHash,
        roleId: recruiterRole.id,
      },
    });
    usersByName.set(name, user);
  }

  // mock job id ("job-1") -> real database UUID
  const jobIdMap = new Map<string, string>();
  for (const job of mockJobs) {
    let record = await prisma.job.findFirst({
      where: { organizationId: organization.id, title: job.title, department: job.department },
    });
    if (!record) {
      record = await prisma.job.create({
        data: {
          organizationId: organization.id,
          title: job.title,
          department: job.department,
          location: job.location,
          employmentType: EMPLOYMENT_TYPE_TO_ENUM[job.employmentType] as never,
          workArrangement: WORK_ARRANGEMENT_TO_ENUM[job.workArrangement] as never,
          experienceLevel: EXPERIENCE_LEVEL_TO_ENUM[job.experienceLevel] as never,
          status: JOB_STATUS_TO_ENUM[job.status] as never,
          description: `${job.title} at HireVoice — a ${job.experienceLevel.toLowerCase()} role on the ${job.department} team.`,
          requiredSkills: [],
          preferredSkills: [],
          openings: job.openings,
          hiringManagerId: usersByName.get(job.hiringManager)?.id,
          recruiterId: usersByName.get(job.recruiter)?.id,
        },
      });
    }
    jobIdMap.set(job.id, record.id);
  }

  // mock candidate id ("cand-1") -> real database UUID
  const candidateIdMap = new Map<string, string>();
  for (const candidate of mockCandidates) {
    const record = await prisma.candidate.upsert({
      where: { organizationId_email: { organizationId: organization.id, email: candidate.email } },
      update: {},
      create: {
        organizationId: organization.id,
        fullName: candidate.name,
        email: candidate.email,
        phone: candidate.phone,
        location: candidate.location,
        experienceSummary: candidate.experience,
        skills: candidate.skills,
        source: candidate.source,
      },
    });
    candidateIdMap.set(candidate.id, record.id);

    const realJobId = jobIdMap.get(candidate.jobId);
    if (realJobId) {
      await prisma.candidateJobApplication.upsert({
        where: { candidateId_jobId: { candidateId: record.id, jobId: realJobId } },
        update: { stage: CANDIDATE_STAGE_TO_ENUM[candidate.stage] as never },
        create: {
          candidateId: record.id,
          jobId: realJobId,
          stage: CANDIDATE_STAGE_TO_ENUM[candidate.stage] as never,
          recruiterId: usersByName.get(candidate.recruiter)?.id,
        },
      });
    }
  }

  // mock interview id ("int-1") -> real database UUID
  const interviewIdMap = new Map<string, string>();
  for (const interview of mockInterviews) {
    const realCandidateId = candidateIdMap.get(interview.candidateId);
    const realJobId = jobIdMap.get(interview.jobId);
    if (!realCandidateId || !realJobId) continue;

    const application = await prisma.candidateJobApplication.findUnique({
      where: { candidateId_jobId: { candidateId: realCandidateId, jobId: realJobId } },
    });
    if (!application) continue;

    // InterviewUID.uid is unique and always created together with its
    // Interview, so it doubles as the idempotency key across reseeds.
    const existingUid = await prisma.interviewUID.findUnique({
      where: { uid: interview.uid },
    });

    let interviewRecord: { id: string; createdAt: Date };
    if (existingUid) {
      interviewRecord = await prisma.interview.findUniqueOrThrow({
        where: { id: existingUid.interviewId },
      });
    } else {
      interviewRecord = await prisma.interview.create({
        data: {
          organizationId: organization.id,
          applicationId: application.id,
          type: INTERVIEW_TYPE_TO_ENUM[interview.type] as never,
          status: INTERVIEW_STATUS_TO_ENUM[interview.status] as never,
          scheduledAt: new Date(`${interview.date} ${interview.time}`),
          interviewerId: usersByName.get(interview.recruiter)?.id,
        },
      });

      await prisma.interviewUID.create({
        data: {
          interviewId: interviewRecord.id,
          uid: interview.uid,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          usageStatus: interview.status === "Completed" ? "USED" : "UNUSED",
        },
      });
    }
    interviewIdMap.set(interview.id, interviewRecord.id);

    const existingInvitation = await prisma.invitation.findFirst({
      where: { interviewId: interviewRecord.id },
    });
    if (!existingInvitation) {
      const invitationStatus = INVITATION_STATUS_TO_ENUM[interview.invitationStatus] as never;
      await prisma.invitation.create({
        data: {
          interviewId: interviewRecord.id,
          status: invitationStatus,
          sentAt: interview.invitationStatus !== "Not Sent" ? interviewRecord.createdAt : null,
          openedAt: interview.invitationStatus === "Opened" ? interviewRecord.createdAt : null,
        },
      });
    }
  }

  // One fully real Evaluation (int-1 / Amara Chen), sourced from the same
  // report already shown in the mock Reports UI — proves Save Recruiter
  // Note / Save Human Decision work end-to-end against a real database.
  // Reports pages themselves stay on mock data this phase (out of scope —
  // see phase summary), but this gives a genuine record to exercise and
  // test those two actions against.
  const seedReport = getReportByInterviewId("int-1");
  const realInt1Id = interviewIdMap.get("int-1");
  if (seedReport && realInt1Id) {
    const evaluation = await prisma.evaluation.upsert({
      where: { interviewId: realInt1Id },
      update: {},
      create: {
        interviewId: realInt1Id,
        aiRecommendation: AI_RECOMMENDATION_TO_ENUM[seedReport.aiRecommendation] as never,
        humanReviewStatus: HUMAN_REVIEW_STATUS_TO_ENUM[seedReport.humanReviewStatus] as never,
        completionStatus: seedReport.completionStatus === "Completed" ? "COMPLETED" : "INCOMPLETE",
        overallScore: seedReport.overallScore,
        strengths: seedReport.strengths,
        clarificationAreas: seedReport.clarificationAreas,
        missingEvidence: seedReport.missingEvidence,
        competencyScores: {
          create: seedReport.competencies.map((competency) => ({
            name: competency.name,
            score: competency.score,
            evidence: competency.evidence,
          })),
        },
      },
    });

    const riya = usersByName.get("Riya Sharma");
    if (riya) {
      const existingNote = await prisma.recruiterNote.findFirst({
        where: { evaluationId: evaluation.id },
      });
      if (!existingNote && seedReport.notes[0]) {
        await prisma.recruiterNote.create({
          data: {
            authorId: riya.id,
            evaluationId: evaluation.id,
            text: seedReport.notes[0].text,
          },
        });
      }

      if (seedReport.humanDecision) {
        const existingDecision = await prisma.humanDecision.findFirst({
          where: { evaluationId: evaluation.id },
        });
        if (!existingDecision) {
          await prisma.humanDecision.create({
            data: {
              evaluationId: evaluation.id,
              reviewerId: riya.id,
              decision: HUMAN_DECISION_TO_ENUM[seedReport.humanDecision] as never,
            },
          });
        }
      }
    }

    console.log(`Seeded 1 full evaluation (Evaluation id: ${evaluation.id}) for interview int-1 (real id: ${realInt1Id}).`);
  }

  console.log(`Seeded organization "${organization.name}".`);
  console.log(`Seeded ${permissions.length} permissions and ${rolesByName.size} roles (${Array.from(rolesByName.keys()).join(", ")}).`);
  console.log(`Seeded ${usersByName.size} staff users, all on the Recruiter role (dev password: ${DEV_SEED_PASSWORD}).`);
  console.log(`Seeded ${jobIdMap.size} jobs, ${candidateIdMap.size} candidates, ${interviewIdMap.size} interviews.`);
  console.log("Done.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
