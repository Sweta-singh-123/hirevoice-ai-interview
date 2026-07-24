import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CreateJobForm } from "@/components/jobs/CreateJobForm";
import { getStaffOptions } from "@/server/data/staff";
import { PERMISSIONS } from "@/server/permission-map";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Create Job | ${siteConfig.fullName}`,
  description: "Define a new role for your hiring pipeline.",
};

export default async function CreateJobPage() {
  const [hiringManagers, recruiters] = await Promise.all([
    getStaffOptions(),
    getStaffOptions(PERMISSIONS.JOB_CREATE),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Create Job"
        description="Define the role, requirements, and ownership details."
      />
      <CreateJobForm hiringManagers={hiringManagers} recruiters={recruiters} />
    </div>
  );
}
