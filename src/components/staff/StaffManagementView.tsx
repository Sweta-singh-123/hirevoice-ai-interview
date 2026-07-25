"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { AddStaffModal } from "@/components/staff/AddStaffModal";
import { EditStaffModal } from "@/components/staff/EditStaffModal";
import { DeleteStaffDialog } from "@/components/staff/DeleteStaffDialog";
import { STAFF_ROLE_OPTIONS, staffRoleLabel } from "@/server/staff-roles";
import { setStaffStatus } from "@/server/actions/staff";
import type { StaffRow } from "@/server/data/staff-management";

const statusVariant: Record<"Active" | "Inactive", BadgeVariant> = {
  Active: "success",
  Inactive: "neutral",
};

function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

type StaffManagementViewProps = {
  staff: StaffRow[];
  currentUserId: string;
};

export function StaffManagementView({ staff, currentUserId }: StaffManagementViewProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("All");
  const [status, setStatus] = useState("All");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffRow | null>(null);
  const [deletingStaff, setDeletingStaff] = useState<StaffRow | null>(null);
  const [pendingStatusId, setPendingStatusId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const filteredStaff = useMemo(() => {
    const query = search.trim().toLowerCase();
    return staff.filter((member) => {
      const matchesSearch =
        query.length === 0 ||
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query);
      const matchesRole = role === "All" || member.roleName === role;
      const matchesStatus =
        status === "All" ||
        (status === "Active" && member.isActive) ||
        (status === "Inactive" && !member.isActive);
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [staff, search, role, status]);

  const hasFilters = search.trim().length > 0 || role !== "All" || status !== "All";

  const clearFilters = () => {
    setSearch("");
    setRole("All");
    setStatus("All");
  };

  const handleToggleStatus = async (member: StaffRow) => {
    setStatusError(null);
    setPendingStatusId(member.id);
    const result = await setStaffStatus({ id: member.id, isActive: !member.isActive });
    setPendingStatusId(null);

    if (!result.ok) {
      setStatusError(result.error);
      return;
    }
    router.refresh();
  };

  return (
    <>
      <Card className="bg-white p-0">
        <div className="flex flex-col gap-4 border-b border-border p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="staff-search" className="sr-only">
              Search staff
            </label>
            <Input
              id="staff-search"
              type="search"
              placeholder="Search by name or email..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="sm:max-w-sm"
            />
            <Button type="button" variant="primary" size="sm" onClick={() => setIsAddOpen(true)}>
              Add Staff
            </Button>
          </div>
          {statusError ? (
            <p role="alert" className="text-xs font-medium text-brand-600">
              {statusError}
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="role-filter" className="sr-only">
                Filter by role
              </label>
              <Select id="role-filter" value={role} onChange={(event) => setRole(event.target.value)}>
                <option value="All">All roles</option>
                {STAFF_ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="status-filter" className="sr-only">
                Filter by status
              </label>
              <Select id="status-filter" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="All">All statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </Select>
            </div>
          </div>
        </div>

        {filteredStaff.length === 0 ? (
          <EmptyState
            title={hasFilters ? "No staff match your filters" : "No staff yet"}
            description={
              hasFilters
                ? "Try adjusting your search or filters to find what you're looking for."
                : "Add your first staff member to get started."
            }
            action={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Email</th>
                  <th className="px-6 py-3 font-medium">Role</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Created</th>
                  <th className="px-6 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStaff.map((member) => {
                  const isSelf = member.id === currentUserId;
                  return (
                    <tr key={member.id} className="border-b border-border last:border-0 hover:bg-surface-muted">
                      <td className="px-6 py-4 font-medium text-foreground">
                        {member.name}
                        {isSelf ? <span className="ml-2 text-xs font-normal text-muted">(you)</span> : null}
                      </td>
                      <td className="px-6 py-4 text-muted">{member.email}</td>
                      <td className="px-6 py-4">
                        <Badge variant="brand">{staffRoleLabel(member.roleName)}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={statusVariant[member.isActive ? "Active" : "Inactive"]}>
                          {member.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-muted">{formatDate(member.createdAt)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            className="text-sm font-medium text-brand-600 hover:underline"
                            onClick={() => setEditingStaff(member)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || pendingStatusId === member.id}
                            title={isSelf ? "You cannot deactivate your own account." : undefined}
                            className="text-sm font-medium text-foreground/70 hover:underline disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:no-underline"
                            onClick={() => void handleToggleStatus(member)}
                          >
                            {pendingStatusId === member.id
                              ? "Updating..."
                              : member.isActive
                                ? "Deactivate"
                                : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? "You cannot delete your own account." : undefined}
                            className="text-sm font-medium text-brand-600 hover:underline disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:no-underline"
                            onClick={() => setDeletingStaff(member)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <AddStaffModal open={isAddOpen} onClose={() => setIsAddOpen(false)} />
      <EditStaffModal
        key={editingStaff?.id ?? "none"}
        open={editingStaff !== null}
        onClose={() => setEditingStaff(null)}
        staff={editingStaff}
      />
      <DeleteStaffDialog open={deletingStaff !== null} onClose={() => setDeletingStaff(null)} staff={deletingStaff} />
    </>
  );
}
