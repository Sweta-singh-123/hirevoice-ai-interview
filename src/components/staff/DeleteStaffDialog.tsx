"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { deleteStaffMember } from "@/server/actions/staff";
import type { StaffRow } from "@/server/data/staff-management";

type DeleteStaffDialogProps = {
  open: boolean;
  onClose: () => void;
  staff: StaffRow | null;
};

export function DeleteStaffDialog({ open, onClose, staff }: DeleteStaffDialogProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const handleClose = () => {
    setServerError(null);
    onClose();
  };

  const handleConfirm = async () => {
    if (!staff) return;
    setIsSubmitting(true);
    const result = await deleteStaffMember({ id: staff.id });
    setIsSubmitting(false);

    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    router.refresh();
    handleClose();
  };

  if (!staff) return null;

  return (
    <Modal open={open} onClose={handleClose} title="Delete staff member">
      <div className="flex flex-col gap-4">
        {serverError ? <FormStatusBanner variant="error" message={serverError} /> : null}
        <p className="text-sm text-foreground">
          Are you sure you want to delete <span className="font-semibold">{staff.name}</span> (
          {staff.email})? This staff member will lose access immediately and this cannot be undone
          from this screen.
        </p>
        <div className="mt-2 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={() => void handleConfirm()} disabled={isSubmitting}>
            {isSubmitting ? "Deleting..." : "Delete staff member"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
