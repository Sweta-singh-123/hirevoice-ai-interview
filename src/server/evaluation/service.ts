import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { evaluationOutputSchema, EvaluationError, type InterviewEvaluationInput, type EvaluationOutput } from "./types";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

function buildEvaluationPrompt(input: InterviewEvaluationInput): string {
  const answeredCount = input.answers.filter((a) => a.answerText && a.answerText.trim()).length;
  const totalQuestions = input.questions.length;
  const isComplete = answeredCount === totalQuestions && totalQuestions > 0;

  const questionsStr = input.questions
    .map(
      (q) =>
        `Q${q.order}: ${q.prompt}${q.competencyTag ? ` [${q.competencyTag}]` : ""}`,
    )
    .join("\n");

  const answersStr = input.answers
    .map((a) => {
      const status = a.answerText && a.answerText.trim() ? "ANSWERED" : "SKIPPED";
      const inputMode = a.inputMode === "VOICE" ? " (voice transcribed)" : "";
      return `Q${a.questionOrder} [${status}${inputMode}]: ${a.answerText || "(no response)"}`;
    })
    .join("\n");

  return `You are an expert technical interviewer evaluating interview responses.

Evaluate this candidate's interview on a scale of 0-10 (0=poor, 5=mid-level, 10=excellent).

**Interview Context:**
- Candidate: ${input.candidateName}
- Position: ${input.jobTitle}
- Interview Template: ${input.templateName}
- Interview Complete: ${isComplete}
- Questions Answered: ${answeredCount}/${totalQuestions}
${input.interviewDurationSeconds ? `- Duration: ${Math.round(input.interviewDurationSeconds / 60)} minutes` : ""}

**Job Description:**
${input.jobDescription}

**Questions Asked:**
${questionsStr}

**Candidate Responses:**
${answersStr}

**Evaluation Instructions:**

1. If the interview is incomplete (not all questions answered), recommend INTERVIEW_INCOMPLETE and do not score.

2. For complete interviews, score on these competencies (adjust based on job requirements):
   - Problem Solving: Ability to break down problems, think systematically
   - Technical Depth: Domain knowledge relevant to the role
   - Communication: Clarity and structure of responses
   - Collaboration & Teamwork: Evidence of working well with others
   - Ownership & Initiative: Proactivity and taking responsibility

3. For each competency:
   - Assign a 0-10 score only if there is specific evidence in the transcript
   - Assign null if evidence is insufficient (due to skipped questions or vague responses)
   - Provide concrete evidence quotations or paraphrases, not generic commentary

4. Overall score: Average of scored competencies (ignore null scores). Round to nearest 0.5.

5. Recommendation logic:
   - 8.5+: STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW
   - 7-8.4: RECOMMENDED_FOR_HUMAN_REVIEW
   - 5-6.9: ADDITIONAL_REVIEW_REQUIRED
   - <5 or multiple null scores: INSUFFICIENT_EVIDENCE
   - Incomplete interview: INTERVIEW_INCOMPLETE

6. Bias guardrails - DO NOT consider:
   - Accent, speech style, or language fluency (unless critical to the role)
   - Name, age, location, or demographics
   - Personal attributes unrelated to job fit
   - Education institution prestige unless directly relevant
   - Only evaluate job-related competencies

7. Strengths: 2-3 specific, observable strengths backed by evidence
8. Clarification Areas: 2-3 areas where more detail would help
9. Missing Evidence: For incomplete interviews or skipped questions, list what couldn't be assessed

Return your evaluation as JSON matching the required schema.`;
}

export async function evaluateInterview(input: InterviewEvaluationInput): Promise<EvaluationOutput> {
  // Validate input
  if (!input.interviewId || !input.candidateId || !input.jobId) {
    throw new EvaluationError("INVALID_INPUT", "Missing required interview identifiers");
  }

  if (!input.questions || input.questions.length === 0) {
    throw new EvaluationError("INVALID_INPUT", "No interview questions provided");
  }

  // Check for API key
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new EvaluationError(
      "NOT_CONFIGURED",
      "Anthropic API key not configured. Set ANTHROPIC_API_KEY environment variable.",
    );
  }

  try {
    const prompt = buildEvaluationPrompt(input);

    const response = await client.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 2000,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    // Extract text from response
    const textContent = response.content.find((block) => block.type === "text");
    if (!textContent || textContent.type !== "text") {
      throw new EvaluationError("INVALID_RESPONSE", "No text content in API response");
    }

    // Parse JSON from response
    let evaluation: unknown;
    try {
      // Try to extract JSON from markdown code blocks if present
      const jsonMatch = textContent.text.match(/```(?:json)?\s*([\s\S]*?)\s*```/) ||
        textContent.text.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        throw new Error("No JSON found in response");
      }

      const jsonStr = jsonMatch[1] || jsonMatch[0];
      evaluation = JSON.parse(jsonStr);
    } catch {
      throw new EvaluationError(
        "PARSE_ERROR",
        "Failed to parse API response as JSON",
        { rawResponse: textContent.text.slice(0, 500) },
      );
    }

    // Validate against schema
    const validationResult = evaluationOutputSchema.safeParse(evaluation);
    if (!validationResult.success) {
      const issues = validationResult.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
      throw new EvaluationError(
        "VALIDATION_ERROR",
        "Evaluation output does not match expected schema",
        { issues },
      );
    }

    return validationResult.data;
  } catch (error) {
    // Re-throw if already an EvaluationError
    if (error instanceof EvaluationError) {
      throw error;
    }

    // Handle network/API errors
    if (error instanceof Anthropic.APIError) {
      if (error.status === 429) {
        throw new EvaluationError("RATE_LIMITED", "API rate limit exceeded", { retryAfter: 60 });
      }
      if (error.status === 401) {
        throw new EvaluationError("AUTHENTICATION_ERROR", "Invalid API credentials");
      }
      if (error.status >= 500) {
        throw new EvaluationError("API_ERROR", `API error: ${error.message}`, { status: error.status });
      }
    }

    if (error instanceof Error) {
      throw new EvaluationError("EVALUATION_ERROR", `Evaluation failed: ${error.message}`);
    }

    throw new EvaluationError("UNKNOWN_ERROR", "Unknown error during evaluation");
  }
}
