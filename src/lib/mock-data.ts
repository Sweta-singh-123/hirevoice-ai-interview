export type JobStatus = "Open" | "Draft" | "On Hold" | "Closed";
export type EmploymentType = "Full-time" | "Part-time" | "Contract" | "Internship";
export type WorkArrangement = "Remote" | "Hybrid" | "On-site";
export type ExperienceLevel = "Entry-level" | "Mid-level" | "Senior" | "Lead / Principal";

export type Job = {
  id: string;
  title: string;
  department: string;
  location: string;
  employmentType: EmploymentType;
  workArrangement: WorkArrangement;
  experienceLevel: ExperienceLevel;
  status: JobStatus;
  candidateCount: number;
  openings: number;
  hiringManager: string;
  recruiter: string;
  createdDate: string;
};

export type CandidateStage =
  | "Applied"
  | "Screening"
  | "Interview"
  | "Offer"
  | "Hired"
  | "Rejected";

export type InterviewStatus =
  | "Not Scheduled"
  | "Scheduled"
  | "Completed"
  | "Cancelled"
  | "Expired"
  | "In Progress";

export type Candidate = {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  appliedRole: string;
  jobId: string;
  experience: string;
  skills: string[];
  stage: CandidateStage;
  interviewStatus: InterviewStatus;
  recruiter: string;
  source: string;
  appliedDate: string;
};

export type InterviewType =
  | "HR Screening"
  | "Technical"
  | "System Design"
  | "Behavioral"
  | "Final Round";

export type InvitationStatus = "Not Sent" | "Sent" | "Opened";
export type DeviceCheckStatus = "Not performed" | "Passed" | "Failed";

export type Interview = {
  id: string;
  uid: string;
  candidate: string;
  candidateId: string;
  job: string;
  jobId: string;
  type: InterviewType;
  date: string;
  time: string;
  status: InterviewStatus;
  recruiter: string;
  invitationStatus: InvitationStatus;
  deviceCheckStatus: DeviceCheckStatus;
};

export const departments = [
  "Engineering",
  "Product",
  "Design",
  "Data & Analytics",
  "Sales",
  "Marketing",
  "Customer Success",
  "People & HR",
];

export const locations = [
  "Bengaluru, IN",
  "Remote",
  "New York, US",
  "London, UK",
  "Berlin, DE",
  "Singapore",
];

export const recruiters = ["Riya Sharma", "Marcus Lee", "Fatima Al-Sayed", "Tom Becker"];

export const hiringManagers = ["Aditi Rao", "Kevin O'Brien", "Sana Malik", "Liam Foster"];

export const employmentTypes: EmploymentType[] = [
  "Full-time",
  "Part-time",
  "Contract",
  "Internship",
];

export const workArrangements: WorkArrangement[] = ["Remote", "Hybrid", "On-site"];

export const experienceLevels: ExperienceLevel[] = [
  "Entry-level",
  "Mid-level",
  "Senior",
  "Lead / Principal",
];

export const jobStatuses: JobStatus[] = ["Open", "Draft", "On Hold", "Closed"];

export const candidateStages: CandidateStage[] = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Hired",
  "Rejected",
];

export const interviewTypes: InterviewType[] = [
  "HR Screening",
  "Technical",
  "System Design",
  "Behavioral",
  "Final Round",
];

export const interviewTemplates = [
  "Standard Technical Screen",
  "Behavioral Deep Dive",
  "System Design Panel",
  "Culture & Values Fit",
  "Final Leadership Round",
];

export const interviewStatuses: InterviewStatus[] = [
  "Not Scheduled",
  "Scheduled",
  "In Progress",
  "Completed",
  "Cancelled",
  "Expired",
];

export const languages = ["English", "Spanish", "French", "German", "Hindi"];

export const timezones = [
  "IST (UTC+5:30)",
  "GMT (UTC+0)",
  "EST (UTC-5)",
  "PST (UTC-8)",
  "CET (UTC+1)",
];

export const candidateSources = [
  "LinkedIn",
  "Referral",
  "Careers Page",
  "Job Board",
  "Recruiting Agency",
];

export const mockInterviewQuestions = [
  "Tell us about a recent project you're proud of and your specific role in it.",
  "Walk us through how you approach debugging a complex issue in production.",
  "Describe a time you disagreed with a teammate's technical decision. How did you handle it?",
  "How do you prioritize tasks when everything feels urgent?",
  "What's a skill you're currently working to improve, and how are you approaching it?",
  "Do you have any questions for us about the role or team?",
];

export const mockCandidateResponses = [
  "I led the migration of our checkout flow to a new framework, cutting load times by 30%.",
  "I start by reproducing the issue locally, then narrow the scope using logs and targeted tests.",
  "I raised my concerns directly, we compared trade-offs together, and aligned on a shared approach.",
  "I rank tasks by impact and urgency, and communicate trade-offs early with my team.",
  "I'm currently deepening my understanding of system design for large-scale applications.",
  "Yes — I'd love to know more about how the team collaborates day to day.",
];

export const jobs: Job[] = [
  {
    id: "job-1",
    title: "Senior Frontend Engineer",
    department: "Engineering",
    location: "Bengaluru, IN",
    employmentType: "Full-time",
    workArrangement: "Hybrid",
    experienceLevel: "Senior",
    status: "Open",
    candidateCount: 34,
    openings: 2,
    hiringManager: "Aditi Rao",
    recruiter: "Riya Sharma",
    createdDate: "Jul 02, 2026",
  },
  {
    id: "job-2",
    title: "Product Designer",
    department: "Design",
    location: "Remote",
    employmentType: "Full-time",
    workArrangement: "Remote",
    experienceLevel: "Mid-level",
    status: "Open",
    candidateCount: 21,
    openings: 1,
    hiringManager: "Sana Malik",
    recruiter: "Marcus Lee",
    createdDate: "Jul 05, 2026",
  },
  {
    id: "job-3",
    title: "Backend Engineer",
    department: "Engineering",
    location: "Berlin, DE",
    employmentType: "Full-time",
    workArrangement: "On-site",
    experienceLevel: "Mid-level",
    status: "Open",
    candidateCount: 18,
    openings: 3,
    hiringManager: "Aditi Rao",
    recruiter: "Fatima Al-Sayed",
    createdDate: "Jun 28, 2026",
  },
  {
    id: "job-4",
    title: "Data Analyst",
    department: "Data & Analytics",
    location: "New York, US",
    employmentType: "Full-time",
    workArrangement: "Hybrid",
    experienceLevel: "Entry-level",
    status: "Draft",
    candidateCount: 0,
    openings: 1,
    hiringManager: "Kevin O'Brien",
    recruiter: "Tom Becker",
    createdDate: "Jul 12, 2026",
  },
  {
    id: "job-5",
    title: "Engineering Manager",
    department: "Engineering",
    location: "London, UK",
    employmentType: "Full-time",
    workArrangement: "Hybrid",
    experienceLevel: "Lead / Principal",
    status: "On Hold",
    candidateCount: 9,
    openings: 1,
    hiringManager: "Liam Foster",
    recruiter: "Riya Sharma",
    createdDate: "Jun 20, 2026",
  },
  {
    id: "job-6",
    title: "Customer Success Manager",
    department: "Customer Success",
    location: "Singapore",
    employmentType: "Full-time",
    workArrangement: "On-site",
    experienceLevel: "Mid-level",
    status: "Open",
    candidateCount: 12,
    openings: 2,
    hiringManager: "Sana Malik",
    recruiter: "Marcus Lee",
    createdDate: "Jul 10, 2026",
  },
  {
    id: "job-7",
    title: "Growth Marketing Lead",
    department: "Marketing",
    location: "Remote",
    employmentType: "Full-time",
    workArrangement: "Remote",
    experienceLevel: "Senior",
    status: "Closed",
    candidateCount: 27,
    openings: 1,
    hiringManager: "Kevin O'Brien",
    recruiter: "Fatima Al-Sayed",
    createdDate: "Jun 08, 2026",
  },
  {
    id: "job-8",
    title: "HR Business Partner",
    department: "People & HR",
    location: "Bengaluru, IN",
    employmentType: "Full-time",
    workArrangement: "Hybrid",
    experienceLevel: "Mid-level",
    status: "Open",
    candidateCount: 6,
    openings: 1,
    hiringManager: "Aditi Rao",
    recruiter: "Tom Becker",
    createdDate: "Jul 15, 2026",
  },
];

export const candidates: Candidate[] = [
  {
    id: "cand-1",
    name: "Amara Chen",
    email: "amara.chen@example.com",
    phone: "+91 98765 43210",
    location: "Bengaluru, IN",
    appliedRole: "Senior Frontend Engineer",
    jobId: "job-1",
    experience: "6 yrs",
    skills: ["React", "TypeScript", "Next.js"],
    stage: "Interview",
    interviewStatus: "Completed",
    recruiter: "Riya Sharma",
    source: "LinkedIn",
    appliedDate: "Jul 08, 2026",
  },
  {
    id: "cand-2",
    name: "Diego Ramirez",
    email: "diego.ramirez@example.com",
    phone: "+1 415 555 0132",
    location: "Remote",
    appliedRole: "Product Designer",
    jobId: "job-2",
    experience: "4 yrs",
    skills: ["Figma", "Design Systems", "User Research"],
    stage: "Screening",
    interviewStatus: "Scheduled",
    recruiter: "Marcus Lee",
    source: "Referral",
    appliedDate: "Jul 09, 2026",
  },
  {
    id: "cand-3",
    name: "Priya Nair",
    email: "priya.nair@example.com",
    phone: "+91 90123 45678",
    location: "Berlin, DE",
    appliedRole: "Backend Engineer",
    jobId: "job-3",
    experience: "5 yrs",
    skills: ["Node.js", "PostgreSQL", "AWS"],
    stage: "Interview",
    interviewStatus: "Completed",
    recruiter: "Fatima Al-Sayed",
    source: "Careers Page",
    appliedDate: "Jul 03, 2026",
  },
  {
    id: "cand-4",
    name: "Jordan Blake",
    email: "jordan.blake@example.com",
    phone: "+1 212 555 0184",
    location: "New York, US",
    appliedRole: "Data Analyst",
    jobId: "job-4",
    experience: "1 yr",
    skills: ["SQL", "Python", "Tableau"],
    stage: "Applied",
    interviewStatus: "Not Scheduled",
    recruiter: "Tom Becker",
    source: "Job Board",
    appliedDate: "Jul 14, 2026",
  },
  {
    id: "cand-5",
    name: "Sofia Marino",
    email: "sofia.marino@example.com",
    phone: "+44 7700 900123",
    location: "London, UK",
    appliedRole: "Senior Frontend Engineer",
    jobId: "job-1",
    experience: "7 yrs",
    skills: ["Vue", "React", "Accessibility"],
    stage: "Offer",
    interviewStatus: "Completed",
    recruiter: "Riya Sharma",
    source: "LinkedIn",
    appliedDate: "Jun 30, 2026",
  },
  {
    id: "cand-6",
    name: "Noah Williams",
    email: "noah.williams@example.com",
    phone: "+65 8123 4567",
    location: "Singapore",
    appliedRole: "Customer Success Manager",
    jobId: "job-6",
    experience: "3 yrs",
    skills: ["Onboarding", "Account Management"],
    stage: "Screening",
    interviewStatus: "Scheduled",
    recruiter: "Marcus Lee",
    source: "Referral",
    appliedDate: "Jul 11, 2026",
  },
  {
    id: "cand-7",
    name: "Hana Kobayashi",
    email: "hana.kobayashi@example.com",
    phone: "+81 90 1234 5678",
    location: "Remote",
    appliedRole: "Growth Marketing Lead",
    jobId: "job-7",
    experience: "8 yrs",
    skills: ["Growth Strategy", "SEO", "Paid Media"],
    stage: "Rejected",
    interviewStatus: "Completed",
    recruiter: "Fatima Al-Sayed",
    source: "Recruiting Agency",
    appliedDate: "Jun 15, 2026",
  },
  {
    id: "cand-8",
    name: "Ethan Okafor",
    email: "ethan.okafor@example.com",
    phone: "+234 802 123 4567",
    location: "Bengaluru, IN",
    appliedRole: "HR Business Partner",
    jobId: "job-8",
    experience: "5 yrs",
    skills: ["Employee Relations", "HRIS"],
    stage: "Applied",
    interviewStatus: "Not Scheduled",
    recruiter: "Tom Becker",
    source: "Careers Page",
    appliedDate: "Jul 16, 2026",
  },
  {
    id: "cand-9",
    name: "Lucia Fernandez",
    email: "lucia.fernandez@example.com",
    phone: "+34 612 345 678",
    location: "Berlin, DE",
    appliedRole: "Backend Engineer",
    jobId: "job-3",
    experience: "3 yrs",
    skills: ["Java", "Spring Boot", "Kafka"],
    stage: "Interview",
    interviewStatus: "Scheduled",
    recruiter: "Fatima Al-Sayed",
    source: "Job Board",
    appliedDate: "Jul 07, 2026",
  },
  {
    id: "cand-10",
    name: "Marcus Webb",
    email: "marcus.webb@example.com",
    phone: "+1 312 555 0199",
    location: "Bengaluru, IN",
    appliedRole: "Senior Frontend Engineer",
    jobId: "job-1",
    experience: "9 yrs",
    skills: ["React", "GraphQL", "Design Systems"],
    stage: "Hired",
    interviewStatus: "Completed",
    recruiter: "Riya Sharma",
    source: "LinkedIn",
    appliedDate: "Jun 22, 2026",
  },
];

export const interviews: Interview[] = [
  {
    id: "int-1",
    uid: "ENF-INT-2026-A7K9P2",
    candidate: "Amara Chen",
    candidateId: "cand-1",
    job: "Senior Frontend Engineer",
    jobId: "job-1",
    type: "Technical",
    date: "Jul 21, 2026",
    time: "10:00 AM",
    status: "Completed",
    recruiter: "Riya Sharma",
    invitationStatus: "Opened",
    deviceCheckStatus: "Passed",
  },
  {
    id: "int-2",
    uid: "ENF-INT-2026-Q3M8T1",
    candidate: "Diego Ramirez",
    candidateId: "cand-2",
    job: "Product Designer",
    jobId: "job-2",
    type: "HR Screening",
    date: "Jul 24, 2026",
    time: "2:30 PM",
    status: "Scheduled",
    recruiter: "Marcus Lee",
    invitationStatus: "Opened",
    deviceCheckStatus: "Not performed",
  },
  {
    id: "int-3",
    uid: "ENF-INT-2026-Z1X4D7",
    candidate: "Priya Nair",
    candidateId: "cand-3",
    job: "Backend Engineer",
    jobId: "job-3",
    type: "System Design",
    date: "Jul 19, 2026",
    time: "11:00 AM",
    status: "Completed",
    recruiter: "Fatima Al-Sayed",
    invitationStatus: "Opened",
    deviceCheckStatus: "Passed",
  },
  {
    id: "int-4",
    uid: "ENF-INT-2026-H5W2L9",
    candidate: "Sofia Marino",
    candidateId: "cand-5",
    job: "Senior Frontend Engineer",
    jobId: "job-1",
    type: "Final Round",
    date: "Jul 18, 2026",
    time: "4:00 PM",
    status: "Completed",
    recruiter: "Riya Sharma",
    invitationStatus: "Opened",
    deviceCheckStatus: "Passed",
  },
  {
    id: "int-5",
    uid: "ENF-INT-2026-B9N3F6",
    candidate: "Noah Williams",
    candidateId: "cand-6",
    job: "Customer Success Manager",
    jobId: "job-6",
    type: "HR Screening",
    date: "Jul 25, 2026",
    time: "9:30 AM",
    status: "Scheduled",
    recruiter: "Marcus Lee",
    invitationStatus: "Sent",
    deviceCheckStatus: "Not performed",
  },
  {
    id: "int-6",
    uid: "ENF-INT-2026-K2Y7R4",
    candidate: "Lucia Fernandez",
    candidateId: "cand-9",
    job: "Backend Engineer",
    jobId: "job-3",
    type: "Technical",
    date: "Jul 23, 2026",
    time: "1:00 PM",
    status: "In Progress",
    recruiter: "Fatima Al-Sayed",
    invitationStatus: "Opened",
    deviceCheckStatus: "Passed",
  },
  {
    id: "int-7",
    uid: "ENF-INT-2026-T8C1V5",
    candidate: "Hana Kobayashi",
    candidateId: "cand-7",
    job: "Growth Marketing Lead",
    jobId: "job-7",
    type: "Behavioral",
    date: "Jun 18, 2026",
    time: "3:00 PM",
    status: "Cancelled",
    recruiter: "Fatima Al-Sayed",
    invitationStatus: "Opened",
    deviceCheckStatus: "Not performed",
  },
  {
    id: "int-8",
    uid: "ENF-INT-2026-M4J6Q0",
    candidate: "Marcus Webb",
    candidateId: "cand-10",
    job: "Senior Frontend Engineer",
    jobId: "job-1",
    type: "Final Round",
    date: "Jun 25, 2026",
    time: "10:30 AM",
    status: "Expired",
    recruiter: "Riya Sharma",
    invitationStatus: "Sent",
    deviceCheckStatus: "Not performed",
  },
];
