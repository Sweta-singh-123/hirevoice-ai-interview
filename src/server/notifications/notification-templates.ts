/**
 * Notification templates for all event types.
 * Safe content for candidates, operational details for staff.
 */

export const notificationTemplates = {
  // CANDIDATE NOTIFICATIONS
  INTERVIEW_ASSIGNED: {
    getTitle: (jobTitle: string) => `Interview scheduled for ${jobTitle}`,
    getMessage: (jobTitle: string, scheduledTime: string, duration: number) =>
      `Your interview for ${jobTitle} has been scheduled for ${scheduledTime} (${duration} minutes).`,
  },

  INTERVIEW_RESCHEDULED: {
    getTitle: () => `Interview rescheduled`,
    getMessage: (jobTitle: string, newTime: string, duration: number) =>
      `Your ${jobTitle} interview has been rescheduled to ${newTime} (${duration} minutes).`,
  },

  INTERVIEW_STARTING_SOON: {
    getTitle: () => `Your interview is starting soon`,
    getMessage: (jobTitle: string, minutes: number) =>
      `Your ${jobTitle} interview starts in ${minutes} minutes. Please ensure you're in a quiet environment with a stable internet connection.`,
  },

  INTERVIEW_CANCELLED: {
    getTitle: () => `Interview cancelled`,
    getMessage: (jobTitle: string) =>
      `Your ${jobTitle} interview has been cancelled. Please contact the recruiter for more information.`,
  },

  INTERVIEW_COMPLETED: {
    getTitle: () => `Interview completed`,
    getMessage: () =>
      `Thank you for completing your interview. We will review your responses and get back to you soon.`,
  },

  STATUS_UPDATED: {
    getTitle: (statusLabel: string) => `Update: ${statusLabel}`,
    getMessage: (statusLabel: string) =>
      `Your application status has been updated to: ${statusLabel}. We'll be in touch with next steps.`,
  },

  NEXT_ROUND_INVITATION: {
    getTitle: () => `Invited to next round`,
    getMessage: (jobTitle: string) =>
      `Congratulations! You've been selected to advance in the ${jobTitle} interview process.`,
  },

  // STAFF NOTIFICATIONS
  CANDIDATE_STARTED_INTERVIEW: {
    getTitle: (candidateName: string) =>
      `${candidateName} started interview`,
    getMessage: (candidateName: string, jobTitle: string) =>
      `${candidateName} has started their ${jobTitle} interview.`,
  },

  CANDIDATE_COMPLETED_INTERVIEW: {
    getTitle: (candidateName: string) =>
      `${candidateName} completed interview`,
    getMessage: (candidateName: string, jobTitle: string) =>
      `${candidateName} has completed their ${jobTitle} interview. Review and evaluation are pending.`,
  },

  EVALUATION_COMPLETED: {
    getTitle: (candidateName: string) => `Evaluation: ${candidateName}`,
    getMessage: (candidateName: string) =>
      `Evaluation for ${candidateName}'s interview has been completed. Ready for review.`,
  },

  EVALUATION_FAILED: {
    getTitle: (candidateName: string) => `Evaluation error: ${candidateName}`,
    getMessage: (candidateName: string, error: string) =>
      `Evaluation for ${candidateName} could not be completed. ${error}`,
  },

  CANDIDATE_REQUIRES_REVIEW: {
    getTitle: () => `Manual review needed`,
    getMessage: (candidateName: string) =>
      `${candidateName}'s interview requires manual review due to incomplete data.`,
  },

  INTERVIEW_EXPIRED: {
    getTitle: () => `Interview expired`,
    getMessage: (candidateName: string) =>
      `${candidateName}'s interview session has expired without completion.`,
  },

  EMAIL_DELIVERY_FAILED: {
    getTitle: () => `Email delivery failed`,
    getMessage: (recipientEmail: string, type: string) =>
      `Failed to send ${type} email to ${recipientEmail}. Please resend manually.`,
  },

  OFFER_SENT: {
    getTitle: (jobTitle: string) => `Offer for ${jobTitle}`,
    getMessage: (jobTitle: string) =>
      `An offer for the ${jobTitle} position has been sent to you. Please review and respond within the deadline.`,
  },

  OFFER_ACCEPTED: {
    getTitle: (jobTitle: string) => `Offer accepted for ${jobTitle}`,
    getMessage: (jobTitle: string) =>
      `Congratulations! The candidate has accepted the ${jobTitle} position.`,
  },

  OFFER_DECLINED: {
    getTitle: (jobTitle: string) => `Offer declined for ${jobTitle}`,
    getMessage: (jobTitle: string) =>
      `The candidate has declined the ${jobTitle} offer.`,
  },

  APPLICATION_STATUS_UPDATED: {
    getTitle: () => `Application status updated`,
    getMessage: (statusLabel: string) =>
      `Your application status has been updated to: ${statusLabel}.`,
  },
} as const;
