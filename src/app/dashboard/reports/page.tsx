import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ReportsListView } from "@/components/reports/ReportsListView";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Reports | ${siteConfig.fullName}`,
  description: "Review AI-generated interview evidence reports.",
};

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
