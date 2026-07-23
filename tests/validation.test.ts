import { describe, expect, it } from "vitest";
import { createJobSchema } from "@/server/validation/job";
import { addCandidateSchema } from "@/server/validation/candidate";
import { scheduleInterviewSchema } from "@/server/validation/interview";
import { saveHumanDecisionSchema } from "@/server/validation/decision";
import { saveRecruiterNoteSchema } from "@/server/validation/notes";

describe("createJobSchema", () => {
  it("accepts a valid job payload", () => {
    const result = createJobSchema.safeParse({
      title: "Senior Frontend Engineer",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "Build things.",
      openings: 1,
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty title", () => {
    const result = createJobSchema.safeParse({
      title: "",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "Build things.",
      openings: 1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid employment type enum value", () => {
    const result = createJobSchema.safeParse({
      title: "Engineer",
      department: "Engineering",
      location: "Remote",
      employmentType: "NOT_A_REAL_TYPE",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "Build things.",
      openings: 1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects zero openings", () => {
    const result = createJobSchema.safeParse({
      title: "Engineer",
      department: "Engineering",
      location: "Remote",
      employmentType: "FULL_TIME",
      workArrangement: "REMOTE",
      experienceLevel: "SENIOR",
      description: "Build things.",
      openings: 0,
    });
    expect(result.success).toBe(false);
  });
});

describe("addCandidateSchema", () => {
  it("accepts a valid candidate payload", () => {
    const result = addCandidateSchema.safeParse({
      fullName: "Jane Doe",
      email: "jane@example.com",
      jobId: "11111111-1111-4111-8111-111111111111",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid email", () => {
    const result = addCandidateSchema.safeParse({
      fullName: "Jane Doe",
      email: "not-an-email",
      jobId: "11111111-1111-4111-8111-111111111111",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-UUID jobId", () => {
    const result = addCandidateSchema.safeParse({
      fullName: "Jane Doe",
      email: "jane@example.com",
      jobId: "job-1",
    });
    expect(result.success).toBe(false);
  });
});

describe("scheduleInterviewSchema", () => {
  const base = {
    candidateId: "11111111-1111-4111-8111-111111111111",
    jobId: "22222222-2222-4222-8222-222222222222",
    interviewType: "TECHNICAL",
    interviewerId: "33333333-3333-4333-8333-333333333333",
    scheduledAt: new Date().toISOString(),
  };

  it("accepts a valid schedule payload", () => {
    expect(scheduleInterviewSchema.safeParse(base).success).toBe(true);
  });

  it("rejects a missing scheduledAt", () => {
    const rest: Record<string, unknown> = { ...base };
    delete rest.scheduledAt;
    expect(scheduleInterviewSchema.safeParse(rest).success).toBe(false);
  });

  it("rejects an invalid interview type", () => {
    expect(
      scheduleInterviewSchema.safeParse({ ...base, interviewType: "NOT_REAL" }).success,
    ).toBe(false);
  });
});

describe("saveHumanDecisionSchema — only the 5 allowed decisions", () => {
  const validDecisions = [
    "ADVANCE_TO_NEXT_ROUND",
    "HOLD",
    "REQUEST_ADDITIONAL_ASSESSMENT",
    "NOT_SELECTED",
    "HIRED",
  ];

  it.each(validDecisions)("accepts %s", (decision) => {
    const result = saveHumanDecisionSchema.safeParse({
      evaluationId: "11111111-1111-4111-8111-111111111111",
      decision,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a decision outside the allowed set (e.g. a raw Hire/Reject bypass)", () => {
    const result = saveHumanDecisionSchema.safeParse({
      evaluationId: "11111111-1111-4111-8111-111111111111",
      decision: "REJECTED",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-UUID evaluationId", () => {
    const result = saveHumanDecisionSchema.safeParse({
      evaluationId: "rep-1",
      decision: "HIRED",
    });
    expect(result.success).toBe(false);
  });
});

describe("saveRecruiterNoteSchema", () => {
  it("rejects a note attached to neither an evaluation nor a candidate", () => {
    const result = saveRecruiterNoteSchema.safeParse({ text: "Some note" });
    expect(result.success).toBe(false);
  });

  it("accepts a note attached to a candidate", () => {
    const result = saveRecruiterNoteSchema.safeParse({
      text: "Some note",
      candidateId: "11111111-1111-4111-8111-111111111111",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty note text", () => {
    const result = saveRecruiterNoteSchema.safeParse({
      text: "",
      candidateId: "11111111-1111-4111-8111-111111111111",
    });
    expect(result.success).toBe(false);
  });
});
