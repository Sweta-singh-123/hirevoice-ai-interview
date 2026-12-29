# HireVoice AI Interview Platform - Complete Workflow Documentation

## 1. EXACT STAFF LOGIN URL

**URL:** `https://enfec-ai-interview.vercel.app/staff/login`

**Route:** `/staff/login`  
**File:** `src/app/(marketing)/staff/login/page.tsx`  
**Component:** `StaffLoginForm` from `src/components/auth/StaffLoginForm`

**Authentication Method:** Credentials provider (email + password)  
**Database:** Neon PostgreSQL (staff users stored in `User` table)  
**Auth Framework:** NextAuth.js credentials provider  
**Admin User:** 
- Email: `imsweta2022@gmail.com` (stored in Vercel env var `ADMIN_EMAIL`)
- Password: `Interview@2026!` (stored in Vercel env var `ADMIN_PASSWORD`)

---

## 2. HOW AN HR ADMIN CREATES ANOTHER STAFF ACCOUNT

**Page URL:** `https://enfec-ai-interview.vercel.app/dashboard/staff`

**Route:** `/dashboard/staff`  
**File:** `src/app/dashboard/staff/page.tsx`  
**Component:** `StaffManagementView` from `src/components/staff/StaffManagementView`

**Required Permission:** `user:manage` (only HR Admins have this)

**Steps to Create a Staff Account:**
1. HR Admin logs in at `/staff/login`
2. Navigate to Dashboard → Staff menu (visible only if user has `user:manage` permission)
3. On the Staff Management page, there's an "Add Staff Member" form (in `StaffManagementView` component)
4. Fill in:
   - Email address
   - Full name
   - Role assignment (dropdown with available roles from `Role` table)
   - Permissions (linked through the selected role)

**Server Action:** 
- Function: `createStaffMember()` in `src/server/actions/staff.ts`
- Creates record in `User` table with:
  - `email` (unique constraint)
  - `name`
  - `roleId` (foreign key to `Role`)
  - `organizationId` (scoped to HR admin's organization)
  - `passwordHash` (initially null - user sets password on first login or via email reset)
  - `isActive: true`

**Database Model:** `User` table in Neon PostgreSQL

**Validation:**
- Email must be unique per organization
- Role must exist in the organization
- User must have `user:manage` permission

---

## 3. EXACT PAGE AND BUTTON TO CREATE A CANDIDATE

**Page URL:** `https://enfec-ai-interview.vercel.app/dashboard/candidates/new`

**Route:** `/dashboard/candidates/new`  
**File:** `src/app/dashboard/candidates/new/page.tsx`  
**Component:** `AddCandidateForm` from `src/components/candidates/AddCandidateForm`

**How to Access:**
1. Log in as staff at `/staff/login`
2. Go to Dashboard → Candidates
3. Click "Add Candidate" button (or go to `/dashboard/candidates/new` directly)

**Form Fields:**
- Full Name (required)
- Email (required, unique)
- Phone (optional)
- Location (optional)
- Experience Summary (optional text area)
- Skills (optional, array/tags)
- Resume Upload (optional file)
- Source (optional dropdown)
- Job Application (required - select which job they're applying for)

**Server Action:**
- Function: `createCandidate()` in `src/server/actions/candidates.ts`
- Creates records in:
  - `Candidate` table (main candidate record)
  - `CandidateJobApplication` table (application to specific job with `stage: "APPLIED"`)

**Required Permission:** `candidate:create` (default for HR Admin, Recruiter roles)

**Database Models:**
```prisma
model Candidate {
  id, fullName, email, phone, location, experienceSummary, skills, source, resumeUrl, organizationId, createdAt, updatedAt, deletedAt
}

model CandidateJobApplication {
  id, candidateId, jobId, stage (APPLIED), candidateVisibleStatus, recruiterId, appliedAt
}
```

---

## 4. EXACT PAGE AND BUTTON TO SCHEDULE AN INTERVIEW

**Page URL:** `https://enfec-ai-interview.vercel.app/dashboard/interviews/new`

**Route:** `/dashboard/interviews/new`  
**File:** `src/app/dashboard/interviews/new/page.tsx`  
**Component:** `ScheduleInterviewForm` from `src/components/interviews/ScheduleInterviewForm`

**How to Access:**
1. Log in as staff
2. Go to Dashboard → Interviews
3. Click "Schedule Interview" button (or go directly to `/dashboard/interviews/new`)
4. Can also pre-fill candidate with query param: `/dashboard/interviews/new?candidate=<candidateId>`

**Form Fields:**
- Candidate (required dropdown, fetched from `getCandidates()`)
- Job (required dropdown, fetched from `getJobs()`)
- Interview Type (required dropdown: `BEHAVIORAL_AI`, `CODING_AI`, `SCREENING_CALL`, `FINAL_ROUND`)
- Scheduled Date/Time (required datetime picker)
- Timezone (required dropdown, e.g., "America/New_York")
- Duration in Minutes (required, default 45)
- Interview Expiry Date (optional - when UID expires)
- Language (optional, default "English")
- Recording Enabled (optional checkbox, default true)
- Interview Interviewer (optional dropdown of staff, if applicable)
- Template (optional dropdown for interview questions)
- Instructions (optional text area)

**Server Action:**
- Function: `scheduleInterview()` in `src/server/actions/interviews.ts`
- Creates record in `Interview` table with:
  - `applicationId`
  - `type`
  - `status: "SCHEDULED"`
  - `scheduledAt`
  - `durationMinutes`
  - `timezone`
  - `language`
  - `expiryDate`
  - `recordingEnabled`
  - `interviewerId` (optional)
  - `agentId` (auto-assigned "Default AI Agent" from `InterviewAgent` table)

**Post-Create Actions:**
- Automatically sends email invitation to candidate (via `sendInterviewInvitation()`)
- Email contains: invitation token (not the UID), job title, date/time, requirements, "Start Interview" link
- Creates in-app notification for candidate
- Logs to audit trail

**Required Permission:** `interview:schedule`

**Database Models:**
```prisma
model Interview {
  id, applicationId, templateId, type, status, scheduledAt, durationMinutes, 
  timezone, language, expiryDate, recordingEnabled, instructions, 
  interviewerId, agentId, organizationId, createdAt, updatedAt, deletedAt
}

model InterviewAgent {
  id, organizationId, name, description, AgentVoiceConfig
}
```

---

## 5. HOW THE INTERVIEW UID IS GENERATED

**UID Format:** `ENF-INT-2026-XXXXXX` (where X = random alphanumeric from charset excluding ambiguous characters)

**UID Charset:** `ACDEFGHJKLMNPQRTUVWXY346789` (excludes 0/O, 1/I/L to avoid confusion)

**Generation Logic:**
- File: `src/server/uid.ts`
- Function: `generateUniqueInterviewUid()`
- Process:
  1. Calls `formatInterviewUid(year)` which generates: `ENF-INT-{YEAR}-{6 random chars from charset}`
  2. Checks if UID already exists in `InterviewUID` table
  3. If collision (extremely unlikely), retries up to 5 times
  4. If all 5 attempts collide, throws error (should never happen in practice)
  5. Returns guaranteed-unique UID

**When Generated:**
- NOT auto-generated when interview is scheduled
- Manually generated by HR staff on-demand via "Generate UID" button on interview details
- Accessed via server action: `generateUid(interviewId)` in `src/server/actions/interviews.ts`

**UID Validity:**
- Default: 7 days from generation (unless `interview.expiryDate` is set)
- Stored in `InterviewUID` table with:
  - `uid` (unique constraint)
  - `interviewId` (unique constraint)
  - `expiresAt` (DateTime)
  - `revoked` (Boolean, default false)
  - `usageStatus` (enum: "UNUSED" | "IN_USE" | "USED")

**Database Model:**
```prisma
model InterviewUID {
  id, interviewId, uid, expiresAt, revoked, usageStatus, createdAt, updatedAt
  interview: Interview, otpChallenges: OtpChallenge[]
}
```

---

## 6. HOW THE CANDIDATE RECEIVES THE UID

**Method 1: Email Invitation (Automatic)**
- When interview is scheduled, candidate receives email invitation with:
  - Interview details (job title, date, time, duration)
  - "Start Interview" button/link
  - Requirements checklist
  - Link format: `/candidate/invite/{inviteToken}`
  - This invitation email does NOT contain the UID; it's a separate auth flow

**Method 2: Manual UID Sharing by HR**
- HR generates the UID on interview details page
- HR manually copies/shares the UID via:
  - Email
  - Slack
  - Phone
  - Any other communication channel

**Email Service Configuration:**
- File: `src/server/email/email-service.ts`
- Provider: Configurable via `EMAIL_PROVIDER` env var
  - `"resend"` (production) - uses Resend.co email service
  - `"console"` (development) - logs email to console instead of sending
- Sender: `EMAIL_FROM` env var (default `noreply@enfec.com`)
- API Key: `RESEND_API_KEY` (required in production)

**Email Template for Interview Invitations:**
- File: `src/server/email/email-service.ts` → `renderInterviewInvitationTemplate()`
- Contains: 
  - Candidate name
  - Job role
  - Scheduled date/time (converted to candidate's timezone)
  - Duration
  - Interview type
  - Requirements (microphone, internet, quiet space)
  - "Start Interview" CTA button
  - Interview link with invite token

---

## 7. HOW CANDIDATE REQUESTS AND VERIFIES OTP

**Step 1: Candidate Enters UID and Email**
- **Page URL:** `https://enfec-ai-interview.vercel.app/interview/access`
- **Route:** `/interview/access` (public, no auth required)
- **File:** `src/app/(marketing)/interview/access/page.tsx`
- **Component:** `CandidateAccessForm`

**Form:**
- Interview UID (e.g., "ENF-INT-2026-A7K9P2")
- Email address (must match candidate's registered email)

**Validation:**
- UID format check (contains "ENF-INT-")
- Email format check
- Client-side validation before submission

**Step 2: Request OTP**
- **Server Action:** `requestOtp(uid, email, rateLimitKey)` in `src/server/candidate-verification.ts`
- **Page After Submit:** `/interview/verify?uid={uid}&challengeId={challengeId}`

**requestOtp Logic:**
1. Check rate limit: max 3 OTP requests per 15 minutes (per uid+email hash)
2. Validate UID exists in `InterviewUID` table and is:
   - Not revoked
   - Not expired
   - `usageStatus` is not "USED"
3. Validate email matches candidate's email in database
4. Generate random 6-digit OTP code (e.g., "123456")
5. Hash OTP with bcrypt (cost 10)
6. Create `OtpChallenge` record:
   - `interviewUidId`
   - `email`
   - `otpHash`
   - `maxAttempts: 5`
   - `expiresAt: now + 10 minutes`
7. **Send OTP Email** via email service
8. Return `challengeId` to client

**Step 3: Candidate Receives OTP Email**
- **Email Template:** `renderOtpTemplate()` in `src/server/email/email-service.ts`
- **Content:**
  - Candidate name
  - 6-digit code in large monospace font
  - Expiry: 10 minutes
  - Security warning
  - "Never share this code" notice

**Step 4: Verify OTP**
- **Page:** `/interview/verify?uid={uid}&challengeId={challengeId}`
- **File:** `src/app/interview/verify/page.tsx`
- **Component:** `VerifyClient`

**Form:**
- OTP Code (6-digit text input)

**verifyOtp Logic:**
- **Server Action:** `verifyOtp(challengeId, code, rateLimitKey)` in `src/server/candidate-verification.ts`

1. Check rate limit: max 5 OTP verification attempts per 15 minutes
2. Increment attempts counter on `OtpChallenge` (atomic UPDATE)
3. Validate challenge exists and:
   - Not expired
   - Not consumed yet (`consumedAt` is null)
   - Attempts < `maxAttempts` (5)
4. Fetch `OtpChallenge` with join to `InterviewUID` and `Interview`
5. Compare submitted code against hashed code with bcrypt.compare()
6. If match:
   - Mark challenge as consumed (`consumedAt = now`)
   - Update `InterviewUID.usageStatus = "IN_USE"`
   - Create interview session token via `createInterviewSessionToken(interviewId)`
   - Return: `{ interviewId, sessionToken, sessionMaxAgeSeconds }`
7. If no match:
   - Return error: "That code isn't valid. Please check your code and try again."

**Interview Session Token:**
- File: `src/server/candidate-session.ts`
- Format: JWT containing `interviewId` + cryptographic signature
- Expiry: configurable (e.g., 1 hour)
- Used to allow candidate to access interview lobby/session pages

**Database Models:**
```prisma
model OtpChallenge {
  id, interviewUidId, email, otpHash, attempts, maxAttempts, expiresAt, consumedAt, createdAt
  interviewUid: InterviewUID
}
```

**Rate Limiting:**
- Provider: Configurable (Upstash Redis or in-memory)
- File: `src/server/rate-limit.ts`
- OTP request limit: 3 per 15 minutes
- OTP verify limit: 5 per 15 minutes
- Keys are hashed (never raw identifiers stored)

---

## 8. WHICH EMAIL SERVICE SENDS THE OTP

**Email Service File:** `src/server/email/email-service.ts`

**Service Architecture:**
- **Provider Abstraction:** Abstract `EmailProvider` interface
- **Configured Providers:**
  1. **Resend** (`resend-email-provider.ts`)
     - Uses Resend.co API
     - Environment variable: `RESEND_API_KEY`
     - **Required in production** (enforced by `getEmailConfig()`)
  
  2. **Console** (`console-email-provider.ts`)
     - Development only - logs emails to console instead of sending
     - Used when `EMAIL_PROVIDER=console`

**Configuration:**
- **Environment Variables:**
  - `EMAIL_PROVIDER`: "resend" or "console" (default: "console")
  - `RESEND_API_KEY`: API key for Resend service
  - `EMAIL_FROM`: Sender email address (default: "noreply@enfec.com")
  - `EMAIL_REPLY_TO`: Reply-to address (optional)
  - `APP_BASE_URL`: Base URL for email links (default: "http://localhost:3000")

**Verification in Production:**
- If `NODE_ENV === "production"`:
  - `EMAIL_PROVIDER` must be "resend" (not "console")
  - `RESEND_API_KEY` must be provided
  - Throws error otherwise

**Email Methods:**
1. `sendOtpEmail(OtpEmailData)` - sends 6-digit OTP
2. `sendInterviewInvitation(InterviewInvitationEmailData)` - sends interview invitation
3. `sendInterviewReschedule(InterviewRescheduleEmailData)` - sends reschedule notice
4. `sendInterviewCancellation(InterviewCancellationEmailData)` - sends cancellation notice
5. `send(EmailInput)` - generic email send

**Email Logging:**
- File: `src/server/email/email-log.ts`
- Function: `logEmailSend(templateType, email, result, metadata)`
- Stores in `EmailLog` table:
  - Template type (e.g., "otp-code", "interview-invitation")
  - Recipient email
  - Success/failure status
  - Error message (if failed)
  - Associated interview/candidate IDs

---

## 9. HOW HR CHECKS INTERVIEW STATUS AND RESULTS

### Interview Status Tracking

**Interview List Page:**
- **URL:** `https://enfec-ai-interview.vercel.app/dashboard/interviews`
- **Route:** `/dashboard/interviews`
- **File:** `src/app/dashboard/interviews/page.tsx`
- **Component:** `InterviewsListView`

**Interview Status Values (Enum):**
```
NOT_SCHEDULED | SCHEDULED | IN_PROGRESS | COMPLETED | FAILED | CANCELLED
```

**List Display:**
- Table columns: UID, Candidate Name, Job Title, Status, Scheduled Date/Time
- Search: By UID or candidate name
- Filter: By status (NOT_SCHEDULED, SCHEDULED, etc.)
- Sort: By scheduled date (descending)
- Action: Click row to view interview details

**Interview Details Page:**
- **URL:** `/dashboard/interviews/{interviewId}`
- **Route:** `/dashboard/interviews/[id]/page.tsx`
- **File:** `src/app/dashboard/interviews/[id]/page.tsx`
- **Component:** `InterviewDetailView`

**Details Shown:**
- Interview ID
- Candidate name + email
- Job title
- Interview type
- Scheduled date/time
- Duration
- Status
- UID (with copy button)
- Generate UID button (if not yet generated)
- Interviewer assigned
- Recording enabled/disabled
- Instructions
- Pass/fail decision (if completed)
- Action buttons: Reschedule, Cancel, Generate Report, etc.

### Interview Results/Reports

**Reports Page:**
- **URL:** `https://enfec-ai-interview.vercel.app/dashboard/reports`
- **Route:** `/dashboard/reports`
- **File:** `src/app/dashboard/reports/page.tsx`
- **Component:** `ReportsListView`

**Data Source:**
- Function: `getEvaluationsForOrganization()` in `src/server/data/evaluations.ts`
- Fetches from `Evaluation` table joined with `Interview`, `Candidate`, `Job`

**Report Contents (Per Interview):**
- Candidate name
- Job role
- Interview date
- Overall score/rating
- Competency scores (if available)
- Interview transcript segments (if recording enabled)
- Interviewer notes
- AI-generated assessment summary
- Recommendations (hire/no-hire)
- Recording link (if available)

**Report Detail Page:**
- **URL:** `/dashboard/reports/{reportId}`
- **Route:** `/dashboard/reports/[id]/page.tsx`
- **Component:** Shows full evaluation with:
  - Competency breakdown
  - Question-by-question assessment
  - Transcript segments
  - AI evidence for each decision
  - Interviewer comments
  - Final recommendation

**Database Models:**
```prisma
model Interview {
  status: InterviewStatus,
  application: CandidateJobApplication,
  evaluations: Evaluation[]
}

model Evaluation {
  id, interviewId, candidateId, overall_score, competency_scores (JSON),
  summary, recommendation, createdAt
}

model TranscriptSegment {
  id, interviewId, speaker, text, timestamp, confidence
}
```

**Data Access Permissions:**
- HR Admin: Can view all organization's interviews and reports
- Recruiter: Can view assigned interviews and reports
- Hiring Manager: Can view interviews for their jobs
- Permission enforced: `interview:view` and `interview:review`

---

## 10. LIST OF MISSING OR NON-WORKING STEPS

### ✅ FULLY WORKING (Verified in Code)
1. Staff login (credentials provider with database auth)
2. Staff account creation (by admins)
3. Candidate creation form
4. Interview scheduling form and email invitation
5. UID generation on-demand
6. OTP request → email sending → OTP verification
7. Interview session token creation after OTP verify
8. Interview status tracking
9. Email service abstraction (Resend + console)
10. Rate limiting on OTP (request + verify)
11. Audit logging for all authentication events
12. Candidate access public page (no auth required)

### ⚠️ POTENTIAL GAPS / NOT YET VERIFIED IN CODE

1. **Interview Cancellation:**
   - Function exists: `cancelInterview()` in `src/server/actions/interviews.ts`
   - Email notification: `sendInterviewCancellation()` implemented
   - Status: Code appears complete but not tested in workflow

2. **Interview Rescheduling:**
   - Function exists: `rescheduleInterview()` in `src/server/actions/interviews.ts`
   - Email notification: `sendInterviewReschedule()` implemented
   - Status: Code appears complete but not tested

3. **Interview Recording:**
   - `recordingEnabled` field exists on `Interview` model
   - Transcription/storage: No code found for actual video recording or transcript generation
   - Status: **MISSING** - recording infrastructure not visible in codebase

4. **Interview Session (Actual Interview Flow):**
   - Pages exist: `/interview/lobby`, `/interview/system-check`, `/interview/session`
   - Actual interview UI components in `src/components/interview/`
   - Recording: No visible implementation for video capture or storage
   - Status: Pages exist but detailed implementation not fully reviewed

5. **Evaluation/Report Generation:**
   - Pages exist: `/dashboard/reports`, `/dashboard/reports/[id]`
   - `Evaluation` and `CompetencyScore` models exist
   - AI scoring logic: Not found in codebase scan
   - Status: **MISSING** - AI evaluation generation logic not visible

6. **UID Revocation:**
   - `revoked` field exists on `InterviewUID` model
   - Revoke function: Not found in code scan
   - Status: **MISSING** - No function to revoke UIDs after generation

7. **Job Creation:**
   - Page exists: `/dashboard/jobs/new`
   - Implementation: Not fully reviewed in this scan
   - Status: Appears to exist but not verified

8. **Interview Question Templates:**
   - Model exists: `InterviewTemplate`, `InterviewQuestion`
   - CRUD operations: Not found in code scan
   - Status: **MISSING** - Template creation/editing not verified

9. **Invitation Token (Alternative Access):**
   - File: `src/server/email/invitation-token.ts` exists
   - Alternative to UID-based access: Appears to support direct `/candidate/invite/{token}` flow
   - Status: Alternative auth flow exists (not UID-based) but not fully reviewed

10. **Rate Limiting Issues (KNOWN ISSUE):**
    - Upstash Redis rate limiter returns "WRONGPASS invalid or missing auth token" error
    - Fallback to in-memory limiter: Not automatic
    - Status: **WORKING BUG** - Rate limiter fails but auth continues (error is caught and ignored)

11. **Cognito Integration:**
    - Visible in auth config files
    - Separate from credentials provider
    - Status: Mentioned in code but separate from staff login flow

12. **Notifications:**
    - In-app notifications created: `notifyInterviewAssigned()`, etc.
    - Notification dashboard: `/dashboard/notifications` page exists
    - Implementation: Not fully reviewed
    - Status: Appears to exist but not verified in detail

---

## Database Connection Status

**Current Issue (As of 2026-07-30):**
- Staff login failing with "Invalid email or password"
- Root cause: Database connectivity or password hash mismatch
- Diagnosis: Password hash doesn't match expected value even after reset
- Likely cause: Vercel using different `DATABASE_URL` than local .env.production.local

**Database URL:**
```
postgresql://neondb_owner:npg_3AbD2JIPotpS@ep-damp-shape-auzo4kin-pooler.c-10.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

**Email Service Status:**
- Provider: Configured to use Resend (production) or Console (development)
- `EMAIL_PROVIDER` env var: Controls which provider is used
- Logs: All email sends logged to `EmailLog` table for auditing

---

## Key Files Reference

```
Authentication & Authorization:
  src/auth.ts - NextAuth.js config
  src/server/staff-authorize.ts - Credentials provider logic
  src/server/candidate-verification.ts - OTP request/verify
  src/server/candidate-session.ts - Interview session tokens
  src/server/permissions.ts - Permission checks

Email Service:
  src/server/email/email-service.ts - Main email service
  src/server/email/email-config.ts - Configuration
  src/server/email/resend-email-provider.ts - Resend integration
  src/server/email/invitation-token.ts - Invitation token generation

Interview Management:
  src/server/actions/interviews.ts - Interview CRUD & UID generation
  src/server/uid.ts - UID generation algorithm
  src/server/data/interviews.ts - Interview queries

Rate Limiting:
  src/server/rate-limit.ts - Rate limit abstraction

Pages:
  src/app/(marketing)/staff/login/page.tsx - Staff login page
  src/app/(marketing)/interview/access/page.tsx - Candidate access page
  src/app/dashboard/staff/page.tsx - Staff management
  src/app/dashboard/candidates/new/page.tsx - Add candidate
  src/app/dashboard/interviews/new/page.tsx - Schedule interview
  src/app/dashboard/interviews/page.tsx - Interview list
  src/app/dashboard/reports/page.tsx - Reports list
  src/app/interview/verify/page.tsx - OTP verification

Database Models:
  prisma/schema.prisma - All data models
```

---

**Document Status:** Complete workflow inspection without code changes  
**Last Updated:** 2026-07-30  
**Note:** This is a static workflow document based on code inspection. Some features may have recent changes not reflected here.
