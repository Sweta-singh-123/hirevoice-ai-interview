import { z } from "zod";
import { STAFF_ROLE_VALUES } from "@/server/staff-roles";

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2, { message: "Full name must be at least 2 characters." }),
  email: z.string().trim().email({ message: "Enter a valid email address." }),
  password: z.string().min(8, { message: "Password must be at least 8 characters." }),
  role: z.enum(STAFF_ROLE_VALUES, { message: "Select a valid role." }),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const updateStaffSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string().trim().min(2, { message: "Full name must be at least 2 characters." }).optional(),
  email: z.string().trim().email({ message: "Enter a valid email address." }).optional(),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters." })
    .optional()
    .or(z.literal("")),
  role: z.enum(STAFF_ROLE_VALUES, { message: "Select a valid role." }).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;

export const staffStatusSchema = z.object({
  id: z.string().uuid(),
  isActive: z.boolean(),
});

export const staffIdSchema = z.object({
  id: z.string().uuid(),
});
