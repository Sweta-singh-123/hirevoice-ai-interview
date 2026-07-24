import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { JobsListView } from "@/components/jobs/JobsListView";
import { getJobs } from "@/server/data/jobs";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Jobs | ${siteConfig.fullName}`,
  description: "Manage open roles and track candidate pipelines.",
};

// Reads live, organization-scoped data every request — never serve a
// build-time snapshot for this page.
export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const jobs = await getJobs();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Jobs"
        description="Manage open roles and track candidate pipelines."
        action={
          <Button href={siteConfig.newJobHref} variant="primary" size="sm">
            Create Job
          </Button>
        }
      />
      <JobsListView jobs={jobs} />
    </div>
  );
}
