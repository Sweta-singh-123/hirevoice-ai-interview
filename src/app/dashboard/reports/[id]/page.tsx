import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ReportDetailClient } from "@/components/reports/ReportDetailClient";
import { getEvaluationForInterview } from "@/server/data/evaluations";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interview Report | ${siteConfig.fullName}`,
  description: "Detailed AI evidence report for a completed interview.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReportDetailPage({ params }: PageProps) {
  const { id } = await params;
  const evaluation = await getEvaluationForInterview(id);

  if (!evaluation) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Card className="w-full max-w-md bg-white text-center">
          <h1 className="text-xl font-semibold text-foreground">Report not found</h1>
          <p className="mt-2 text-sm text-muted">
            This report may have been removed, or the link may be incorrect.
          </p>
          <Button href={siteConfig.reportsHref} variant="secondary" size="md" className="mt-6">
            Back to Reports
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={siteConfig.reportsHref}
        className="text-sm font-medium text-muted hover:text-foreground"
      >
        ← Back to Reports
      </Link>
      <ReportDetailClient evaluation={evaluation} />
    </div>
  );
}
