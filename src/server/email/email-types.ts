/**
 * Email system type definitions.
 */

export type EmailTemplateType =
  | "otp-code"
  | "interview-invitation"
  | "interview-reminder"
  | "interview-rescheduled"
  | "interview-cancelled"
  | "interview-completed"
  | "candidate-status";

export interface EmailResult {
  ok: true;
  messageId: string;
  provider: string;
}

export interface EmailError {
  ok: false;
  error: string;
  code?: string;
}

export type EmailSendResult = EmailResult | EmailError;

export interface EmailProvider {
  name: string;
  isConfigured(): boolean;
  send(input: EmailInput): Promise<EmailSendResult>;
}

export interface EmailInput {
  from?: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export interface OtpEmailData {
  candidateName: string;
  email: string;
  otpCode: string;
  expiryMinutes: number;
  interviewContext?: string;
}

export interface InterviewInvitationEmailData {
  candidateName: string;
  email: string;
  jobRole: string;
  scheduledAt: Date;
  timezone: string;
  durationMinutes: number;
  interviewType: string;
  recruiterName?: string;
  inviteToken: string;
  appBaseUrl: string;
}

export interface InterviewRescheduleEmailData {
  candidateName: string;
  email: string;
  jobRole: string;
  oldScheduledAt: Date;
  newScheduledAt: Date;
  newTimezone: string;
  durationMinutes: number;
  inviteToken: string;
  appBaseUrl: string;
}

export interface InterviewCancellationEmailData {
  candidateName: string;
  email: string;
  jobRole: string;
  reason?: string;
  recruiterName?: string;
  appBaseUrl: string;
}

export interface InterviewCancelledEmailData {
  candidateName: string;
  email: string;
  jobRole: string;
  scheduledAt: Date;
  reason?: string;
}

export interface InterviewCompletedEmailData {
  candidateName: string;
  email: string;
  jobRole: string;
  completedAt: Date;
  nextSteps?: string;
}

export interface CandidateStatusEmailData {
  candidateName: string;
  email: string;
  jobRole: string;
  status: "ACCEPTED" | "REJECTED" | "PENDING";
  message?: string;
  nextRoundDetails?: string;
}
