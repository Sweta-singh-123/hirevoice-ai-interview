import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CandidatesListView } from "@/components/candidates/CandidatesListView";
import { getCandidates } from "@/server/data/candidates";
import { getJobs } from "@/server/data/jobs";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Candidates | ${siteConfig.fullName}`,
  description: "Track candidates across every stage of your pipeline.",
};

// Reads live, organization-scoped data every request — never serve a
// build-time snapshot for this page.
export const dynamic = "force-dynamic";

export default async function CandidatesPage() {
  const [candidates, jobs] = await Promise.all([getCandidates(), getJobs()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Candidates"
        description="Track candidates across every stage of your pipeline."
        action={
          <Button href={siteConfig.newCandidateHref} variant="primary" size="sm">
            Add Candidate
          </Button>
        }
      />
      <CandidatesListView candidates={candidates} jobs={jobs} />
    </div>
  );
}
