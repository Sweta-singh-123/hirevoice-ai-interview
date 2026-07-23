import type { BadgeVariant } from "@/components/ui/Badge";
import { mockCandidateResponses, mockInterviewQuestions } from "./mock-data";

export type AiRecommendation =
  | "Strongly Recommended for Human Review"
  | "Recommended for Human Review"
  | "Additional Review Required"
  | "Insufficient Evidence"
  | "Interview Incomplete";

export const aiRecommendations: AiRecommendation[] = [
  "Strongly Recommended for Human Review",
  "Recommended for Human Review",
  "Additional Review Required",
  "Insufficient Evidence",
  "Interview Incomplete",
];

export const recommendationBadgeVariant: Record<AiRecommendation, BadgeVariant> = {
  "Strongly Recommended for Human Review": "success",
  "Recommended for Human Review": "success",
  "Additional Review Required": "warning",
  "Insufficient Evidence": "neutral",
  "Interview Incomplete": "dark",
};

export type HumanReviewStatus = "Pending Review" | "In Review" | "Reviewed";

export const humanReviewStatuses: HumanReviewStatus[] = ["Pending Review", "In Review", "Reviewed"];

export const humanReviewStatusBadgeVariant: Record<HumanReviewStatus, BadgeVariant> = {
  "Pending Review": "neutral",
  "In Review": "warning",
  Reviewed: "success",
};

export type HumanDecision =
  | "Advance to Next Round"
  | "Hold"
  | "Request Additional Assessment"
  | "Not Selected"
  | "Hired";

export const humanDecisions: HumanDecision[] = [
  "Advance to Next Round",
  "Hold",
  "Request Additional Assessment",
  "Not Selected",
  "Hired",
];

export const humanDecisionBadgeVariant: Record<HumanDecision, BadgeVariant> = {
  "Advance to Next Round": "success",
  Hold: "warning",
  "Request Additional Assessment": "warning",
  "Not Selected": "dark",
  Hired: "success",
};

export type CompetencyScore = {
  name: string;
  score: number | null;
  evidence: string[];
};

export type TranscriptSegment = {
  timestamp: string;
  speaker: "AI" | "Candidate";
  text: string;
};

export type QuestionAnswer = {
  question: string;
  answer: string;
  evidence: string;
};

export type AuditEvent = {
  timestamp: string;
  actor: string;
  action: string;
};

export type RecruiterNote = {
  author: string;
  date: string;
  text: string;
};

export type InterviewReport = {
  id: string;
  interviewId: string;
  candidateId: string;
  jobId: string;
  completionStatus: "Completed" | "Incomplete";
  completionDate: string;
  durationMinutes: number;
  aiRecommendation: AiRecommendation;
  humanReviewStatus: HumanReviewStatus;
  humanDecision: HumanDecision | null;
  overallScore: number | null;
  competencies: CompetencyScore[];
  strengths: string[];
  clarificationAreas: string[];
  questionsAndAnswers: QuestionAnswer[];
  transcript: TranscriptSegment[];
  missingEvidence: string[];
  notes: RecruiterNote[];
  auditHistory: AuditEvent[];
};

function buildTranscript(count: number): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  let seconds = 5;
  for (let i = 0; i < count; i += 1) {
    const aiTimestamp = new Date(seconds * 1000).toISOString().slice(14, 19);
    segments.push({ timestamp: aiTimestamp, speaker: "AI", text: mockInterviewQuestions[i] });
    seconds += 20;
    const candidateTimestamp = new Date(seconds * 1000).toISOString().slice(14, 19);
    segments.push({
      timestamp: candidateTimestamp,
      speaker: "Candidate",
      text: mockCandidateResponses[i],
    });
    seconds += 40;
  }
  return segments;
}

function buildQuestionsAndAnswers(count: number, evidenceNotes: string[]): QuestionAnswer[] {
  return Array.from({ length: count }).map((_, i) => ({
    question: mockInterviewQuestions[i],
    answer: mockCandidateResponses[i],
    evidence: evidenceNotes[i] ?? "Response directly addressed the question asked.",
  }));
}

export const reports: InterviewReport[] = [
  {
    id: "rep-1",
    interviewId: "int-1",
    candidateId: "cand-1",
    jobId: "job-1",
    completionStatus: "Completed",
    completionDate: "Jul 21, 2026",
    durationMinutes: 42,
    aiRecommendation: "Strongly Recommended for Human Review",
    humanReviewStatus: "Reviewed",
    humanDecision: "Advance to Next Round",
    overallScore: 9.0,
    competencies: [
      {
        name: "Problem Solving",
        score: 9.2,
        evidence: [
          "Described a systematic approach to reproducing and narrowing down production issues.",
          "Gave a concrete example with measurable impact (30% load time reduction).",
        ],
      },
      {
        name: "Technical Depth",
        score: 9.0,
        evidence: [
          "Explained framework migration trade-offs with specific technical detail.",
          "Demonstrated familiarity with debugging tools and log-based diagnosis.",
        ],
      },
      {
        name: "Communication Clarity",
        score: 8.8,
        evidence: ["Answers were structured and easy to follow across all six questions."],
      },
      {
        name: "Collaboration & Teamwork",
        score: 9.1,
        evidence: [
          "Described resolving a technical disagreement by comparing trade-offs collaboratively rather than escalating.",
        ],
      },
      {
        name: "Ownership & Initiative",
        score: 9.0,
        evidence: ["Took ownership of a major migration project end-to-end."],
      },
    ],
    strengths: [
      "Strong, specific examples backed by measurable outcomes.",
      "Clear communication under time constraints.",
      "Demonstrated collaborative conflict resolution.",
    ],
    clarificationAreas: [
      "Limited detail on how decisions were validated with stakeholders outside the immediate team.",
    ],
    questionsAndAnswers: buildQuestionsAndAnswers(6, [
      "Cited a specific, measurable outcome tied to the project described.",
      "Outlined a clear, repeatable debugging process.",
      "Described a concrete resolution approach rather than a general philosophy.",
      "Gave a practical prioritization framework.",
      "Named a specific growth area with a plan.",
      "Asked a relevant, role-specific question.",
    ]),
    transcript: buildTranscript(6),
    missingEvidence: [],
    notes: [
      {
        author: "Riya Sharma",
        date: "Jul 22, 2026",
        text: "Excellent technical depth and communication. Recommending we move forward to the panel round.",
      },
    ],
    auditHistory: [
      {
        timestamp: "Jul 21, 2026 · 10:52 AM",
        actor: "System (AI)",
        action: "Interview completed and evidence report generated.",
      },
      {
        timestamp: "Jul 22, 2026 · 9:10 AM",
        actor: "Riya Sharma",
        action: "Marked report as In Review.",
      },
      {
        timestamp: "Jul 22, 2026 · 9:45 AM",
        actor: "Riya Sharma",
        action: "Added recruiter note.",
      },
      {
        timestamp: "Jul 22, 2026 · 9:47 AM",
        actor: "Riya Sharma",
        action: "Selected human decision: Advance to Next Round. Marked report as Reviewed.",
      },
    ],
  },
  {
    id: "rep-2",
    interviewId: "int-3",
    candidateId: "cand-3",
    jobId: "job-3",
    completionStatus: "Completed",
    completionDate: "Jul 19, 2026",
    durationMinutes: 47,
    aiRecommendation: "Recommended for Human Review",
    humanReviewStatus: "In Review",
    humanDecision: null,
    overallScore: 7.6,
    competencies: [
      {
        name: "Problem Solving",
        score: 7.8,
        evidence: ["Walked through a reasonable debugging approach with logs and targeted tests."],
      },
      {
        name: "Technical Depth",
        score: 8.0,
        evidence: ["Referenced specific technologies (PostgreSQL, AWS) relevant to the role."],
      },
      {
        name: "Communication Clarity",
        score: 7.0,
        evidence: ["Answers were understandable but occasionally brief on specifics."],
      },
      {
        name: "Collaboration & Teamwork",
        score: 7.5,
        evidence: ["Described aligning with a teammate on a shared technical approach."],
      },
      {
        name: "Ownership & Initiative",
        score: 7.7,
        evidence: ["Described proactively deepening system design knowledge."],
      },
    ],
    strengths: [
      "Solid technical fundamentals relevant to the backend role.",
      "Comfortable discussing trade-offs.",
    ],
    clarificationAreas: [
      "Would benefit from more detail on large-scale system design experience.",
      "Limited evidence of leading a project independently.",
    ],
    questionsAndAnswers: buildQuestionsAndAnswers(6, [
      "Answer was relevant but light on quantified impact.",
      "Described a standard debugging process.",
      "Gave a brief but reasonable conflict-resolution example.",
      "Offered a general prioritization approach.",
      "Named a relevant growth area.",
      "Asked a reasonable follow-up question.",
    ]),
    transcript: buildTranscript(6),
    missingEvidence: [],
    notes: [],
    auditHistory: [
      {
        timestamp: "Jul 19, 2026 · 11:48 AM",
        actor: "System (AI)",
        action: "Interview completed and evidence report generated.",
      },
      {
        timestamp: "Jul 21, 2026 · 3:05 PM",
        actor: "Fatima Al-Sayed",
        action: "Marked report as In Review.",
      },
    ],
  },
  {
    id: "rep-3",
    interviewId: "int-4",
    candidateId: "cand-5",
    jobId: "job-1",
    completionStatus: "Completed",
    completionDate: "Jul 18, 2026",
    durationMinutes: 39,
    aiRecommendation: "Additional Review Required",
    humanReviewStatus: "Pending Review",
    humanDecision: null,
    overallScore: 6.0,
    competencies: [
      {
        name: "Problem Solving",
        score: 6.4,
        evidence: ["Described a general debugging approach without a specific example."],
      },
      {
        name: "Technical Depth",
        score: null,
        evidence: [],
      },
      {
        name: "Communication Clarity",
        score: 6.8,
        evidence: ["Answers were clear but frequently high-level."],
      },
      {
        name: "Collaboration & Teamwork",
        score: 5.9,
        evidence: ["Described a disagreement resolution but without a concrete outcome."],
      },
      {
        name: "Ownership & Initiative",
        score: null,
        evidence: [],
      },
    ],
    strengths: ["Clear communicator.", "Comfortable discussing accessibility considerations."],
    clarificationAreas: [
      "Technical depth question did not surface a specific, verifiable example.",
      "No concrete example of independent ownership of a project.",
    ],
    questionsAndAnswers: buildQuestionsAndAnswers(6, [
      "Answer lacked a specific measurable outcome.",
      "General description, no concrete example given.",
      "Described the disagreement but not how it was resolved.",
      "General prioritization philosophy, not role-specific.",
      "Named a growth area without a plan.",
      "Asked a general question about the team.",
    ]),
    transcript: buildTranscript(6),
    missingEvidence: [
      "Technical Depth: no specific project or system was described in enough detail to score.",
      "Ownership & Initiative: no independently-led project was described.",
    ],
    notes: [],
    auditHistory: [
      {
        timestamp: "Jul 18, 2026 · 4:41 PM",
        actor: "System (AI)",
        action: "Interview completed and evidence report generated.",
      },
      {
        timestamp: "Jul 18, 2026 · 4:41 PM",
        actor: "System (AI)",
        action: "Flagged 2 competencies with insufficient evidence for scoring.",
      },
    ],
  },
  {
    id: "rep-4",
    interviewId: "int-7",
    candidateId: "cand-7",
    jobId: "job-7",
    completionStatus: "Incomplete",
    completionDate: "Jun 18, 2026",
    durationMinutes: 6,
    aiRecommendation: "Interview Incomplete",
    humanReviewStatus: "Pending Review",
    humanDecision: null,
    overallScore: null,
    competencies: [
      { name: "Problem Solving", score: null, evidence: [] },
      { name: "Technical Depth", score: null, evidence: [] },
      { name: "Communication Clarity", score: null, evidence: [] },
      { name: "Collaboration & Teamwork", score: null, evidence: [] },
      { name: "Ownership & Initiative", score: null, evidence: [] },
    ],
    strengths: [],
    clarificationAreas: [],
    questionsAndAnswers: buildQuestionsAndAnswers(1, [
      "Only the opening question was reached before the session was cancelled.",
    ]),
    transcript: buildTranscript(1),
    missingEvidence: [
      "Interview was cancelled after the first question — no competency has sufficient evidence to score.",
    ],
    notes: [],
    auditHistory: [
      {
        timestamp: "Jun 18, 2026 · 3:06 PM",
        actor: "System (AI)",
        action: "Candidate cancelled the interview session.",
      },
      {
        timestamp: "Jun 18, 2026 · 3:07 PM",
        actor: "System (AI)",
        action: "Marked interview as Incomplete — no evidence report scored.",
      },
    ],
  },
  {
    id: "rep-5",
    interviewId: "int-8",
    candidateId: "cand-10",
    jobId: "job-1",
    completionStatus: "Incomplete",
    completionDate: "Jun 25, 2026",
    durationMinutes: 14,
    aiRecommendation: "Insufficient Evidence",
    humanReviewStatus: "Pending Review",
    humanDecision: null,
    overallScore: null,
    competencies: [
      {
        name: "Problem Solving",
        score: null,
        evidence: [],
      },
      {
        name: "Technical Depth",
        score: null,
        evidence: [],
      },
      {
        name: "Communication Clarity",
        score: 6.5,
        evidence: ["The two answers given were clear and well organized."],
      },
      { name: "Collaboration & Teamwork", score: null, evidence: [] },
      { name: "Ownership & Initiative", score: null, evidence: [] },
    ],
    strengths: ["Clear communication in the portion completed."],
    clarificationAreas: [
      "Session expired before most competency areas could be assessed.",
    ],
    questionsAndAnswers: buildQuestionsAndAnswers(2, [
      "Answer was on-topic but session ended before follow-up.",
      "Answer was on-topic but session ended before follow-up.",
    ]),
    transcript: buildTranscript(2),
    missingEvidence: [
      "Problem Solving: session expired before this question was reached in enough depth.",
      "Technical Depth: session expired before this question was reached.",
      "Collaboration & Teamwork: session expired before this question was reached.",
      "Ownership & Initiative: session expired before this question was reached.",
    ],
    notes: [],
    auditHistory: [
      {
        timestamp: "Jun 25, 2026 · 10:52 AM",
        actor: "System (AI)",
        action: "Interview link expired before completion.",
      },
      {
        timestamp: "Jun 25, 2026 · 10:53 AM",
        actor: "System (AI)",
        action: "Generated partial evidence report — insufficient evidence to recommend.",
      },
    ],
  },
];

export function getReportById(id: string): InterviewReport | undefined {
  return reports.find((report) => report.id === id);
}

export function getReportByInterviewId(interviewId: string): InterviewReport | undefined {
  return reports.find((report) => report.interviewId === interviewId);
}

export function getReportsForCandidate(candidateId: string): InterviewReport[] {
  return reports.filter((report) => report.candidateId === candidateId);
}

const candidateNotesSeed: Record<string, RecruiterNote[]> = {
  "cand-1": [
    {
      author: "Riya Sharma",
      date: "Jul 22, 2026",
      text: "Great alignment with the frontend platform team's roadmap. Fast-tracking to the panel round.",
    },
  ],
};

export function getCandidateNotes(candidateId: string): RecruiterNote[] {
  return candidateNotesSeed[candidateId] ?? [];
}
