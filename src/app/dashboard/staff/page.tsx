import type { Metadata } from "next";
import { auth } from "@/auth";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { StaffManagementView } from "@/components/staff/StaffManagementView";
import { getStaffList } from "@/server/data/staff-management";
import { DatabaseNotConfiguredError } from "@/server/db";
import { ForbiddenError, UnauthorizedError } from "@/server/permissions";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Staff Management | ${siteConfig.fullName}`,
  description: "Add, edit, and manage staff accounts and roles.",
};

// Session-scoped and reads live data — never serve a stale build-time
// snapshot of who's on staff (same rationale as every other dashboard page).
export const dynamic = "force-dynamic";

export default async function StaffManagementPage() {
  const session = await auth();

  let staff;
  try {
    staff = await getStaffList();
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) {
      return (
        <div className="flex flex-col gap-6">
          <PageHeader title="Staff Management" />
          <FormStatusBanner
            variant="error"
            message="Access restricted to Admins. Contact an administrator if you believe this is a mistake."
          />
        </div>
      );
    }
    if (error instanceof DatabaseNotConfiguredError) {
      return (
        <div className="flex flex-col gap-6">
          <PageHeader title="Staff Management" />
          <FormStatusBanner
            variant="error"
            message="Database not configured — Staff Management requires a real database and cannot run in mock-only mode."
          />
        </div>
      );
    }
    throw error;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Staff Management"
        description="Add, edit, and manage staff accounts, roles, and access."
      />
      <StaffManagementView staff={staff} currentUserId={session?.user.id ?? ""} />
    </div>
  );
}
