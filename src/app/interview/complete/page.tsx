import type { Metadata } from "next";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { getInterviewSessionContext } from "@/lib/interview-session";
import { getRealInterviewSessionContext } from "@/server/interview-session-context";
import { guardCandidateRoute } from "@/server/candidate-route-guard";
import { isDatabaseConfigured } from "@/server/env";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interview Complete | ${siteConfig.fullName}`,
  description: "Your interview has been submitted.",
};

const nextSteps = [
  "Our hiring team will review your interview along with your application.",
  "You'll hear back by email about next steps, typically within 5–7 business days.",
  "No action is needed from you in the meantime.",
];

type PageProps = {
  searchParams: Promise<{ uid?: string }>;
};

export default async function InterviewCompletePage({ searchParams }: PageProps) {
  // Unlike the other candidate routes, a COMPLETED interview is the
  // expected, legitimate state here — it's the only route that allows it.
  const interviewId = await guardCandidateRoute({ allowCompleted: true });

  const { uid } = await searchParams;
  const context = isDatabaseConfigured()
    ? await getRealInterviewSessionContext(interviewId ?? undefined, uid)
    : getInterviewSessionContext(uid);

  return (
    <section className="flex flex-1 items-center justify-center bg-surface-muted py-16">
      <Container className="flex justify-center">
        <Card className="w-full max-w-lg text-center hover:shadow-sm">
          <Badge variant="success" className="mx-auto">
            Interview completed
          </Badge>

          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
            Thank you, {context.candidateName}
          </h1>
          <p className="mt-2 text-sm text-muted">
            Your interview for {context.jobTitle} has been submitted successfully.
          </p>

          <div className="mt-6 rounded-lg border border-border bg-surface-muted p-4 text-left">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              Submission reference
            </p>
            <p className="mt-1 font-mono text-sm font-semibold text-foreground">{context.uid}</p>
          </div>

          <div className="mt-6 text-left">
            <h2 className="text-sm font-semibold text-foreground">What happens next</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {nextSteps.map((step) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600">
                    ✓
                  </span>
                  <span className="text-sm text-muted">{step}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-muted">
            Need help or have a question about your interview? Contact{" "}
            <a href="mailto:support@hirevoice.example" className="font-medium text-brand-600 hover:underline">
              support@hirevoice.example
            </a>
            .
          </p>

          <Button href="/" size="lg" className="mt-6 w-full">
            Return to home
          </Button>
        </Card>
      </Container>
    </section>
  );
}
