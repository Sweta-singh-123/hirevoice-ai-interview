# HireVoice: AI Interview Platform

HireVoice is a full-stack interview platform I built as a learning project. It brings the hiring
interview into one place: recruiters create jobs, add candidates and schedule interviews, and
candidates sign in to their own portal to check their devices and answer questions by voice or text.

**Try it:** https://hirevoice-demo.vercel.app (sample data only)

## Screenshots

![Home page](docs/screenshots/home.jpg)

![Recruiter dashboard with sample figures](docs/screenshots/dashboard.jpg)

![Voice practice interview](docs/screenshots/practice-interview.jpg)

## Features

- Staff sign-in with role-based permissions and audit logging
- Jobs, candidates and interview scheduling
- Separate candidate portal with password login
- Camera and microphone check before the interview
- Live interview that reads questions aloud and takes spoken or typed answers (best in Chrome)
- AI evaluation of interviews (needs an `ANTHROPIC_API_KEY`)

**Built with:** Next.js, React, TypeScript, PostgreSQL, Prisma, Auth.js and Tailwind CSS.

## Run a local demo

Needs PostgreSQL. Put this `DATABASE_URL` and an `AUTH_SECRET` in `.env`, using your own database user:

```bash
createdb hirevoice_demo
export DATABASE_URL="postgresql://USER@localhost:5432/hirevoice_demo"
npm install
npx prisma migrate deploy
npx prisma db seed   # made-up sample data; prints the development staff password
npm run dev
```

## Explore the project

**Live demo:** https://hirevoice-demo.vercel.app (made-up data only; visitors share it)

| Role | Sign in at | Email | Password |
|---|---|---|---|
| Recruiter | [/staff/login](https://hirevoice-demo.vercel.app/staff/login) | `riya.sharma@hirevoice.example` | `DemoStaff-2026` |
| Candidate | [/candidate/login](https://hirevoice-demo.vercel.app/candidate/login) | `amara.chen@example.com` | `DemoCandidate-2026` |

**Voice practice interview:** [/demo-interview](https://hirevoice-demo.vercel.app/demo-interview), no login needed. It reads questions aloud and types what you say (best in Chrome).

### 1. As the recruiter

1. Open the recruiter sign-in page
2. Sign in with the recruiter demo account.
3. Browse **Dashboard**, **Jobs**, **Candidates**, **Interviews** and **Reports**, which are filled with made-up sample data.
4. Under **Candidates**, add a candidate and give them a **Portal password**.
5. Under **Interviews**, schedule an interview for that candidate.

### 2. As the candidate

1. Open the candidate sign-in page in a private browser window
2. Sign in with the candidate demo account.
3. Open **Interviews**, then **View Details**, then **Start Interview**, and answer by voice or text.
   Each demo interview can be taken once.

Voice uses the browser's speech features. AI scoring and email need their own API keys and are off in the demo.

## Development notes

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**The app runs without any setup.** With no `DATABASE_URL` configured, list pages (Jobs,
Candidates, Interviews) read from the static mock data in `src/lib/`, and any action that
requires a database (creating a job, adding a candidate, scheduling an interview, staff sign-in)
shows a clear "Database not configured" message instead of crashing or silently pretending to
succeed with real data.

## Connecting a real database

1. Copy the env template and fill in real values:

   ```bash
   cp .env.example .env
   ```

   - `DATABASE_URL` — a Postgres connection string (local Docker, Neon, Supabase, etc.)
   - `AUTH_SECRET` — generate one with `npx auth secret` or `openssl rand -base64 33`
   - `NEXTAUTH_URL` — usually `http://localhost:3000` for local development

2. Apply the schema to your database:

   ```bash
   npx prisma migrate dev --name init
   ```

3. Seed it with the same fictional data already shown in the mock UI:

   ```bash
   npx prisma db seed
   ```

   This creates a default organization, a `Recruiter` role with every permission, one staff user
   per recruiter/hiring manager name already in the mock data (dev-only password printed by the
   seed script), and the same jobs/candidates/interviews you see on screen today.

4. Restart the dev server. Jobs/Candidates/Interviews now read from Postgres; the create/schedule
   forms and staff login now hit the real database instead of mock-only fallbacks.

Useful Prisma commands during development:

```bash
npx prisma validate   # check schema.prisma is well-formed (no DB connection needed)
npx prisma generate   # regenerate the Prisma Client into src/generated/prisma
npx prisma studio     # browse your data in a local GUI
```

`npx prisma migrate dev` is destructive to your local dev database's shape when the schema
changes — review what it plans to do before confirming. This project does not use
`prisma migrate reset`.

## Rate limiting

`src/server/rate-limit.ts` exposes one shared `checkRateLimit(key, limit, windowMs)` function
that candidate verification, OTP generation/verification, and staff login all call — none of
them depend on a specific backend.

- **Local development and tests:** an in-memory limiter (a plain `Map`), used automatically.
  It resets on every restart and does not work across multiple server instances.
- **Production:** must use [Upstash Redis](https://upstash.com) via its REST API (works from
  any Node.js or Edge runtime, no persistent connection needed). Set:
  - `RATE_LIMIT_STRATEGY="upstash"`
  - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (from your Upstash console)

  These are read server-side only — `rate-limit.ts` has `import "server-only"`, so the
  credentials can never end up in a browser bundle.

Production refuses to start (`src/instrumentation.ts` / `assertSafeProductionConfig`) unless
Upstash is configured, or you explicitly set `RATE_LIMIT_ALLOW_SINGLE_INSTANCE="true"` to
acknowledge a deliberately single-instance deployment still using the in-memory limiter.

## What's real vs. mock right now

- **Real:** database schema (`prisma/schema.prisma`), staff authentication architecture
  (Auth.js, Credentials + JWT sessions), secure server-side interview UID generation, the
  candidate OTP verification flow's structure, Zod-validated server actions with
  permission checks and audit logging, and the Jobs/Candidates/Interviews list pages' data layer.
- **Still mock/UI-only:** the candidate interview session itself (no real AI, speech-to-text,
  text-to-speech, or video), OTP delivery (logs to the server console via a dev-only adapter
  instead of sending a real email/SMS), and most create-form reference dropdowns (recruiter,
  hiring manager, interviewer) still list the static mock names rather than real seeded staff
  records — a follow-up once the dropdowns are wired to the live `User` table.

## Project structure highlights

- `src/lib/` — mock data (`mock-data.ts`, `mock-reports.ts`) used as both UI fallback and the
  source seeded into Postgres.
- `src/server/` — server-only code: `db.ts` (Prisma singleton), `auth`-adjacent permission
  checks (`permissions.ts`), UID generation (`uid.ts`), candidate verification
  (`candidate-verification.ts`), rate limiting (`rate-limit.ts`), validation (`validation/`),
  server actions (`actions/`), and the mock-fallback read layer (`data/`).
- `src/auth.ts` — Auth.js configuration (staff-only; candidates never get a session here).
- `middleware.ts` — protects every `/dashboard/*` route.
- `prisma/schema.prisma` — the full data model. `prisma/seed.ts` — seed script.

## Learn more

- [Next.js Documentation](https://nextjs.org/docs)
- [Prisma Documentation](https://www.prisma.io/docs)
- [Auth.js Documentation](https://authjs.dev)
