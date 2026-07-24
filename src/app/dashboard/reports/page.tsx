import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ReportsListView } from "@/components/reports/ReportsListView";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Reports | ${siteConfig.fullName}`,
  description: "Review AI-generated interview evidence reports.",
};

// Currently reads static mock data (see known gaps in the hardening
// report), but forced dynamic now so this page never gets frozen into a
// stale build-time snapshot once it's wired to live report data.
export const dynamic = "force-dynamic";

export default function ReportsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports"
        description="Review AI-generated evidence for each completed interview."
      />
      <ReportsListView />
    </div>
  );
}
