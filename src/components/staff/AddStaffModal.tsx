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
import { createStaffMember } from "@/server/actions/staff";

type FormState = {
  fullName: string;
  email: string;
  password: string;
  role: string;
};

const initialState: FormState = { fullName: "", email: "", password: "", role: "" };

type FormErrors = Partial<Record<keyof FormState, string>>;

type AddStaffModalProps = {
  open: boolean;
  onClose: () => void;
};

export function AddStaffModal({ open, onClose }: AddStaffModalProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleClose = () => {
    setForm(initialState);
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
    if (form.password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }
    if (!form.role) {
      nextErrors.role = "Select a role.";
    }
    return nextErrors;
  };

  const handleSubmit = async () => {
    const nextErrors = validate();
    setErrors(nextErrors);
    setServerError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    const result = await createStaffMember({
      fullName: form.fullName,
      email: form.email,
      password: form.password,
      role: form.role,
    });
    setIsSubmitting(false);

    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    router.refresh();
    handleClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Add staff member" description="Create a new staff account.">
      <form className="flex flex-col gap-4" noValidate onSubmit={(event) => event.preventDefault()}>
        {serverError ? <FormStatusBanner variant="error" message={serverError} /> : null}

        <div>
          <Label htmlFor="add-staff-name">Full name</Label>
          <Input
            id="add-staff-name"
            value={form.fullName}
            onChange={(event) => updateField("fullName", event.target.value)}
            error={Boolean(errors.fullName)}
          />
          {errors.fullName ? <FieldError>{errors.fullName}</FieldError> : null}
        </div>

        <div>
          <Label htmlFor="add-staff-email">Email</Label>
          <Input
            id="add-staff-email"
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={(event) => updateField("email", event.target.value)}
            error={Boolean(errors.email)}
          />
          {errors.email ? <FieldError>{errors.email}</FieldError> : null}
        </div>

        <div>
          <Label htmlFor="add-staff-password">Password</Label>
          <Input
            id="add-staff-password"
            type="password"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            value={form.password}
            onChange={(event) => updateField("password", event.target.value)}
            error={Boolean(errors.password)}
          />
          {errors.password ? <FieldError>{errors.password}</FieldError> : null}
        </div>

        <div>
          <Label htmlFor="add-staff-role">Role</Label>
          <Select
            id="add-staff-role"
            value={form.role}
            onChange={(event) => updateField("role", event.target.value)}
            error={Boolean(errors.role)}
          >
            <option value="">Select role</option>
            {STAFF_ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          {errors.role ? <FieldError>{errors.role}</FieldError> : null}
        </div>

        <div className="mt-2 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="button" variant="primary" onClick={() => void handleSubmit()} disabled={isSubmitting}>
            {isSubmitting ? "Adding..." : "Add staff"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
