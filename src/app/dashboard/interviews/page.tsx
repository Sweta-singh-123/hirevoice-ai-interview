import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { InterviewsListView } from "@/components/interviews/InterviewsListView";
import { getInterviews } from "@/server/data/interviews";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interviews | ${siteConfig.fullName}`,
  description: "Track scheduled, in-progress, and completed interviews.",
};

// Reads live, organization-scoped data every request — never serve a
// build-time snapshot for this page.
export const dynamic = "force-dynamic";

export default async function InterviewsPage() {
  const interviews = await getInterviews();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Interviews"
        description="Track scheduled, in-progress, and completed interviews."
        action={
          <Button href={siteConfig.newInterviewHref} variant="primary" size="sm">
            Schedule Interview
          </Button>
        }
      />
      <InterviewsListView interviews={interviews} />
    </div>
  );
}
