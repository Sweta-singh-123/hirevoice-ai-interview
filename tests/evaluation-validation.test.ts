import { describe, expect, it } from "vitest";
import { evaluationOutputSchema } from "@/server/evaluation/types";

describe("Evaluation Structured Output Validation", () => {
  const validPayload = {
    overallScore: 7.5,
    recommendation: "RECOMMENDED_FOR_HUMAN_REVIEW",
    strengths: ["Clear communication", "Problem solving"],
    clarificationAreas: ["More examples"],
    missingEvidence: [],
    competencies: [
      {
        name: "Communication",
        score: 8.0,
        evidence: ["Answered clearly"],
      },
      {
        name: "Problem Solving",
        score: 7.0,
        evidence: ["Systematic approach"],
      },
    ],
  };

  describe("valid payloads", () => {
    it("accepts a valid complete evaluation", () => {
      const result = evaluationOutputSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
    });

    it("accepts scores with null value (insufficient evidence)", () => {
      const payload = {
        ...validPayload,
        competencies: [
          {
            name: "Technical Depth",
            score: null,
            evidence: [],
          },
        ],
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it("accepts all 5 recommendation types", () => {
      const recommendations = [
        "STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW",
        "RECOMMENDED_FOR_HUMAN_REVIEW",
        "ADDITIONAL_REVIEW_REQUIRED",
        "INSUFFICIENT_EVIDENCE",
        "INTERVIEW_INCOMPLETE",
      ];

      for (const rec of recommendations) {
        const payload = {
          ...validPayload,
          recommendation: rec,
        };

        const result = evaluationOutputSchema.safeParse(payload);
        expect(result.success).toBe(true);
      }
    });

    it("accepts score at boundaries (0 and 10)", () => {
      const payloadMin = {
        ...validPayload,
        competencies: [
          {
            name: "Test",
            score: 0,
            evidence: [],
          },
        ],
      };

      const payloadMax = {
        ...validPayload,
        competencies: [
          {
            name: "Test",
            score: 10,
            evidence: [],
          },
        ],
      };

      expect(evaluationOutputSchema.safeParse(payloadMin).success).toBe(true);
      expect(evaluationOutputSchema.safeParse(payloadMax).success).toBe(true);
    });
  });

  describe("invalid payloads", () => {
    it("rejects missing required fields", () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { overallScore, ...incomplete } = validPayload;
      const result = evaluationOutputSchema.safeParse(incomplete);
      expect(result.success).toBe(false);
    });

    it("rejects invalid recommendation enum", () => {
      const payload = {
        ...validPayload,
        recommendation: "INVALID_RECOMMENDATION",
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects score below minimum (0)", () => {
      const payload = {
        ...validPayload,
        competencies: [
          {
            name: "Test",
            score: -1,
            evidence: [],
          },
        ],
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects score above maximum (10)", () => {
      const payload = {
        ...validPayload,
        competencies: [
          {
            name: "Test",
            score: 10.5,
            evidence: [],
          },
        ],
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects non-array strengths", () => {
      const payload = {
        ...validPayload,
        strengths: "Not an array",
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects non-array competencies", () => {
      const payload = {
        ...validPayload,
        competencies: "Not an array",
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("allows empty competencies array (but shouldn't happen in practice)", () => {
      const payload = {
        ...validPayload,
        competencies: [],
      };

      const result = evaluationOutputSchema.safeParse(payload);
      // Schema allows it technically, though Claude would never produce this
      expect(result.success).toBe(true);
    });

    it("rejects competency with missing name", () => {
      const payload = {
        ...validPayload,
        competencies: [
          {
            score: 7.0,
            evidence: ["test"],
          },
        ],
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects competency with missing evidence array", () => {
      const payload = {
        ...validPayload,
        competencies: [
          {
            name: "Test",
            score: 7.0,
          },
        ],
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects overall score outside 0-10 range", () => {
      const payloadBelowMin = {
        ...validPayload,
        overallScore: -1,
      };

      const payloadAboveMax = {
        ...validPayload,
        overallScore: 11,
      };

      expect(evaluationOutputSchema.safeParse(payloadBelowMin).success).toBe(
        false,
      );
      expect(evaluationOutputSchema.safeParse(payloadAboveMax).success).toBe(
        false,
      );
    });

    it("rejects string instead of number for score", () => {
      const payload = {
        ...validPayload,
        overallScore: "7.5",
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe("evidence validation", () => {
    it("accepts empty evidence array", () => {
      const payload = {
        ...validPayload,
        competencies: [
          {
            name: "Test",
            score: null,
            evidence: [],
          },
        ],
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it("rejects non-string evidence items", () => {
      const payload = {
        ...validPayload,
        competencies: [
          {
            name: "Test",
            score: 7.0,
            evidence: [123, { text: "invalid" }],
          },
        ],
      };

      const result = evaluationOutputSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });
});
