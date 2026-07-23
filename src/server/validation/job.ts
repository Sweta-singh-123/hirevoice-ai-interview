import { z } from "zod";

export const createJobSchema = z.object({
  title: z.string().trim().min(1, { message: "Job title is required." }),
  department: z.string().trim().min(1, { message: "Select a department." }),
  location: z.string().trim().min(1, { message: "Select a location." }),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"]),
  workArrangement: z.enum(["REMOTE", "HYBRID", "ON_SITE"]),
  experienceLevel: z.enum(["ENTRY_LEVEL", "MID_LEVEL", "SENIOR", "LEAD_PRINCIPAL"]),
  description: z.string().trim().min(1, { message: "Job description is required." }),
  requiredSkills: z.array(z.string()).default([]),
  preferredSkills: z.array(z.string()).default([]),
  responsibilities: z.string().trim().optional(),
  minQualifications: z.string().trim().optional(),
  hiringManagerId: z.string().uuid().optional(),
  recruiterId: z.string().uuid().optional(),
  openings: z.number().int().min(1, { message: "Enter at least 1 opening." }),
  status: z.enum(["OPEN", "DRAFT", "ON_HOLD", "CLOSED"]).default("DRAFT"),
});

export type CreateJobInput = z.infer<typeof createJobSchema>;
