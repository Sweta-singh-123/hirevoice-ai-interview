import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";

/**
 * IMPORTANT CAVEAT: server actions in this app do not yet filter queries by
 * organizationId — multi-tenancy is schema-ready (Organization + optional
 * organizationId on User/Job) but not yet enforced at the action layer. This
 * test proves the DATA MODEL correctly isolates orgs at the query level
 * (a query scoped by organizationId does not leak another org's rows) —
 * it does not claim the server actions themselves enforce this today. See
 * the phase report's "Security limitations" section.
 */

const createdOrgIds: string[] = [];
const createdJobIds: string[] = [];

afterAll(async () => {
  await db.job.deleteMany({ where: { id: { in: createdJobIds } } });
  await db.organization.deleteMany({ where: { id: { in: createdOrgIds } } });
});

describe("Organization data isolation (schema level)", () => {
  it("a job scoped to Org A does not appear when querying scoped to Org B", async () => {
    const orgA = await db.organization.create({ data: { name: `Test Org A ${Date.now()}` } });
    const orgB = await db.organization.create({ data: { name: `Test Org B ${Date.now()}` } });
    createdOrgIds.push(orgA.id, orgB.id);

    const jobA = await db.job.create({
      data: {
        organizationId: orgA.id,
        title: "Org A Only Role",
        department: "Engineering",
        location: "Remote",
        employmentType: "FULL_TIME",
        workArrangement: "REMOTE",
        experienceLevel: "SENIOR",
        status: "DRAFT",
        description: "x",
        requiredSkills: [],
        preferredSkills: [],
      },
    });
    createdJobIds.push(jobA.id);

    const jobsVisibleToOrgB = await db.job.findMany({ where: { organizationId: orgB.id } });
    expect(jobsVisibleToOrgB.find((j) => j.id === jobA.id)).toBeUndefined();

    const jobsVisibleToOrgA = await db.job.findMany({ where: { organizationId: orgA.id } });
    expect(jobsVisibleToOrgA.find((j) => j.id === jobA.id)).toBeDefined();
  });
});
