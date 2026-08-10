import { candidates, interviews } from "./mock-data";

export { mockInterviewQuestions, mockCandidateResponses } from "./mock-data";

export type InterviewSessionContext = {
  uid: string;
  candidateName: string;
  jobTitle: string;
  maskedEmail: string;
  maskedPhone: string;
  durationMinutes: number;
  language: string;
  recruiter: string;
};

const DEFAULT_CONTEXT: InterviewSessionContext = {
  uid: "ENF-INT-2026-A7K9P2",
  candidateName: "Amara Chen",
  jobTitle: "Senior Frontend Engineer",
  maskedEmail: "a****a@example.com",
  maskedPhone: "+91 9**** ***10",
  durationMinutes: 45,
  language: "English",
  recruiter: "Riya Sharma",
};

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const masked =
    local.length <= 2
      ? `${local[0] ?? ""}*`
      : `${local[0]}****${local[local.length - 1]}`;
  return `${masked}@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.match(/\d/g) ?? [];
  if (digits.length <= 4) return phone;
  let seen = 0;
  return phone.replace(/\d/g, (digit) => {
    seen += 1;
    const isVisible = seen <= 3 || seen > digits.length - 2;
    return isVisible ? digit : "•";
  });
}

export function getInterviewSessionContext(uid?: string | null): InterviewSessionContext {
  if (!uid) return DEFAULT_CONTEXT;

  const interview = interviews.find((entry) => entry.uid === uid);
  if (!interview) {
    return { ...DEFAULT_CONTEXT, uid };
  }

  const candidate = candidates.find((entry) => entry.id === interview.candidateId);

  return {
    uid: interview.uid,
    candidateName: interview.candidate,
    jobTitle: interview.job,
    maskedEmail: candidate ? maskEmail(candidate.email) : DEFAULT_CONTEXT.maskedEmail,
    maskedPhone: candidate ? maskPhone(candidate.phone) : DEFAULT_CONTEXT.maskedPhone,
    durationMinutes: DEFAULT_CONTEXT.durationMinutes,
    language: DEFAULT_CONTEXT.language,
    recruiter: interview.recruiter,
  };
}
