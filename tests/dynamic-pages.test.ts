import { readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";

/**
 * Every dashboard page that reads data which can change per request (either
 * live from the database today, or mock data destined to be wired to the
 * database next) must opt into dynamic rendering — otherwise Next.js could
 * serve a stale build-time snapshot. This is a static check on the source
 * files rather than a rendering test, since `dynamic = "force-dynamic"` is a
 * route segment config Next.js reads at build time, not runtime behavior we
 * can observe by calling a function.
 */
const DASHBOARD_PAGES = [
  "src/app/dashboard/page.tsx",
  "src/app/dashboard/jobs/page.tsx",
  "src/app/dashboard/candidates/page.tsx",
  "src/app/dashboard/candidates/[id]/page.tsx",
  "src/app/dashboard/interviews/page.tsx",
  "src/app/dashboard/interviews/[id]/page.tsx",
  "src/app/dashboard/reports/page.tsx",
  "src/app/dashboard/reports/[id]/page.tsx",
];

describe("Database-backed dashboard pages are forced dynamic", () => {
  for (const relativePath of DASHBOARD_PAGES) {
    it(`${relativePath} exports dynamic = "force-dynamic"`, () => {
      const source = readFileSync(join(process.cwd(), relativePath), "utf8");
      expect(source).toMatch(/export const dynamic = ["']force-dynamic["'];/);
    });
  }
});
