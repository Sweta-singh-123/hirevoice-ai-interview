import type { Candidate, Interview } from "./mock-data";
import type { InterviewReport } from "./mock-reports";

export type TimelineEvent = {
  label: string;
  date: string;
};

export function getInterviewTimeline(
  interview: Interview,
  report?: InterviewReport,
): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  if (interview.invitationStatus !== "Not Sent") {
    events.push({ label: "Interview invitation sent", date: interview.date });
  }

  if (interview.invitationStatus === "Opened") {
    events.push({ label: "Candidate opened invitation", date: interview.date });
  }

  if (interview.deviceCheckStatus === "Passed") {
    events.push({ label: "System check completed", date: interview.date });
  }

  if (interview.status === "Completed" || interview.status === "In Progress") {
    events.push({ label: "Interview started", date: `${interview.date}, ${interview.time}` });
  }

  if (interview.status === "Completed") {
    events.push({ label: "Interview completed", date: report?.completionDate ?? interview.date });
    events.push({
      label: "Evidence report generated",
      date: report?.completionDate ?? interview.date,
    });
  } else if (interview.status === "Cancelled") {
    events.push({ label: "Interview cancelled", date: report?.completionDate ?? interview.date });
  } else if (interview.status === "Expired") {
    events.push({ label: "Interview link expired", date: report?.completionDate ?? interview.date });
  } else if (interview.status === "Scheduled") {
    events.push({ label: "Awaiting interview date", date: `${interview.date}, ${interview.time}` });
  }

  return events;
}

export function getCandidateTimeline(
  candidate: Candidate,
  candidateInterviews: Interview[],
): TimelineEvent[] {
  const events: TimelineEvent[] = [
    { label: `Applied to ${candidate.appliedRole}`, date: candidate.appliedDate },
  ];

  candidateInterviews.forEach((interview) => {
    events.push({ label: `${interview.type} interview scheduled`, date: interview.date });
    if (interview.status === "Completed") {
      events.push({ label: `${interview.type} interview completed`, date: interview.date });
    } else if (interview.status === "Cancelled") {
      events.push({ label: `${interview.type} interview cancelled`, date: interview.date });
    }
  });

  events.push({
    label: `Current stage: ${candidate.stage}`,
    date: candidateInterviews.at(-1)?.date ?? candidate.appliedDate,
  });

  return events;
}
