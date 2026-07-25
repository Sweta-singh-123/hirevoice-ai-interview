"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FieldError } from "@/components/ui/FieldError";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { STAFF_ROLE_OPTIONS } from "@/server/staff-roles";
import { updateStaffMember } from "@/server/actions/staff";
import type { StaffRow } from "@/server/data/staff-management";

type FormState = {
  fullName: string;
  email: string;
  password: string;
  role: string;
  isActive: boolean;
};

type FormErrors = Partial<Record<keyof FormState, string>>;

type EditStaffModalProps = {
  open: boolean;
  onClose: () => void;
  staff: StaffRow | null;
};

function stateFromStaff(staff: StaffRow | null): FormState {
  return {
    fullName: staff?.name ?? "",
    email: staff?.email ?? "",
    password: "",
    role: staff?.roleName ?? "",
    isActive: staff?.isActive ?? true,
  };
}

export function EditStaffModal({ open, onClose, staff }: EditStaffModalProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => stateFromStaff(staff));
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleClose = () => {
    setErrors({});
    setServerError(null);
    onClose();
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (form.fullName.trim().length < 2) {
      nextErrors.fullName = "Full name must be at least 2 characters.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (form.password && form.password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }
    if (!form.role) {
      nextErrors.role = "Select a role.";
    }
    return nextErrors;
  };

  const handleSubmit = async () => {
    if (!staff) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    setServerError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    const result = await updateStaffMember({
      id: staff.id,
      fullName: form.fullName,
      email: form.email,
      role: form.role,
      isActive: form.isActive,
      ...(form.password ? { password: form.password } : {}),
    });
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
    <Modal open={open} onClose={handleClose} title="Edit staff member" description={staff.email}>
      <form className="flex flex-col gap-4" noValidate onSubmit={(event) => event.preventDefault()}>
        {serverError ? <FormStatusBanner variant="error" message={serverError} /> : null}

        <div>
          <Label htmlFor="edit-staff-name">Full name</Label>
          <Input
            id="edit-staff-name"
            value={form.fullName}
            onChange={(event) => updateField("fullName", event.target.value)}
            error={Boolean(errors.fullName)}
          />
          {errors.fullName ? <FieldError>{errors.fullName}</FieldError> : null}
        </div>

        <div>
          <Label htmlFor="edit-staff-email">Email</Label>
          <Input
            id="edit-staff-email"
            type="email"
            value={form.email}
            onChange={(event) => updateField("email", event.target.value)}
            error={Boolean(errors.email)}
          />
          {errors.email ? <FieldError>{errors.email}</FieldError> : null}
        </div>

        <div>
          <Label htmlFor="edit-staff-password">New password (optional)</Label>
          <Input
            id="edit-staff-password"
            type="password"
            autoComplete="new-password"
            placeholder="Leave blank to keep current password"
            value={form.password}
            onChange={(event) => updateField("password", event.target.value)}
            error={Boolean(errors.password)}
          />
          {errors.password ? <FieldError>{errors.password}</FieldError> : null}
        </div>

        <div>
          <Label htmlFor="edit-staff-role">Role</Label>
          <Select
            id="edit-staff-role"
            value={form.role}
            onChange={(event) => updateField("role", event.target.value)}
            error={Boolean(errors.role)}
          >
            {STAFF_ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          {errors.role ? <FieldError>{errors.role}</FieldError> : null}
        </div>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(event) => updateField("isActive", event.target.checked)}
            className="h-4 w-4 rounded border-border text-brand-500 focus:ring-brand-500/30"
          />
          Active
        </label>

        <div className="mt-2 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="button" variant="primary" onClick={() => void handleSubmit()} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
