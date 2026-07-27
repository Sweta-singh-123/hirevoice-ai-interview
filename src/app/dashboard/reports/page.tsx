import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ReportsListView } from "@/components/reports/ReportsListView";
import { getEvaluationsForOrganization } from "@/server/data/evaluations";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Reports | ${siteConfig.fullName}`,
  description: "Review AI-generated interview evidence reports.",
};

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const evaluations = await getEvaluationsForOrganization();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports"
        description="Review AI-generated evidence for each completed interview."
      />
      <ReportsListView evaluations={evaluations} />
    </div>
  );
}
