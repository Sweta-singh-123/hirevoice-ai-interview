import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/layout/Logo";
import { CandidateAccessForm } from "@/components/auth/CandidateAccessForm";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import {
  CANDIDATE_SESSION_ERROR_PARAM,
  CANDIDATE_SESSION_ERROR_VALUE,
} from "@/server/candidate-route-guard";
import { isDatabaseConfigured } from "@/server/env";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Candidate Access | ${siteConfig.fullName}`,
  description: "Enter your interview UID to begin.",
};

const instructions = [
  "Have the interview UID from your invitation email ready.",
  "Ensure a stable internet connection before you begin.",
  "Find a quiet, well-lit space for your interview.",
];

type PageProps = {
  searchParams: Promise<{ [CANDIDATE_SESSION_ERROR_PARAM]?: string }>;
};

export default async function CandidateAccessPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const showSessionError = params[CANDIDATE_SESSION_ERROR_PARAM] === CANDIDATE_SESSION_ERROR_VALUE;
  const dbConfigured = isDatabaseConfigured();

  return (
    <section className="flex flex-1 items-center justify-center bg-surface-muted py-16">
      <Container className="grid w-full max-w-4xl gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div className="hidden flex-col gap-6 lg:flex">
          <Logo size="lg" />
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Before you begin
            </h2>
            <p className="mt-2 text-sm text-muted">
              A few things to check before starting your interview.
            </p>
          </div>
          <ul className="flex flex-col gap-4">
            {instructions.map((instruction) => (
              <li key={instruction} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600">
                  ✓
                </span>
                <span className="text-sm text-muted">{instruction}</span>
              </li>
            ))}
          </ul>
        </div>

        <Card className="w-full bg-white hover:shadow-sm">
          <div className="mb-6 flex flex-col items-center gap-4 text-center lg:hidden">
            <Logo size="lg" />
          </div>
          <div className="mb-6 text-center lg:text-left">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Candidate Access
            </h1>
            <p className="mt-1 text-sm text-muted">
              Enter the details from your interview invitation to continue.
            </p>
          </div>

          {showSessionError ? (
            <div className="mb-4">
              <FormStatusBanner
                variant="error"
                message="Your session has expired or is no longer valid. Please verify your access again."
              />
            </div>
          ) : null}

          <CandidateAccessForm dbConfigured={dbConfigured} />

          <p className="mt-5 text-center text-xs leading-relaxed text-muted lg:text-left">
            Your details are used only to verify access to this interview.
          </p>

          <p className="mt-4 text-center text-sm text-muted lg:text-left">
            Are you a staff member?{" "}
            <Link
              href={siteConfig.staffLoginHref}
              className="font-medium text-brand-600 hover:underline"
            >
              Go to staff login
            </Link>
          </p>
        </Card>
      </Container>
    </section>
  );
}
