import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { siteConfig } from "@/config/site";

const features = [
  {
    title: "AI-led interviews",
    description:
      "Structured, adaptive interviews that ask the right follow-up questions based on each candidate's answers.",
  },
  {
    title: "Consistent scoring",
    description:
      "Every candidate is evaluated against the same rubric, removing interviewer bias and variance.",
  },
  {
    title: "Built for teams",
    description:
      "Staff can review transcripts, scores, and recordings in one shared workspace built for hiring teams.",
  },
];

const steps = [
  {
    number: "01",
    title: "Staff creates an interview",
    description: "Define the role, questions, and evaluation criteria in minutes.",
  },
  {
    number: "02",
    title: "Candidate joins securely",
    description: "Candidates get a unique access link — no account setup required.",
  },
  {
    number: "03",
    title: "Review results together",
    description: "Hiring teams review AI-scored transcripts and make faster decisions.",
  },
];

const waveform = [30, 55, 40, 70, 50, 85, 45, 60, 35, 65, 48, 30];

export default function Home() {
  return (
    <>
      <section className="bg-white dark:bg-background">
        <Container className="grid items-center gap-16 py-20 sm:py-28 lg:grid-cols-2 lg:py-32">
          <div className="flex flex-col items-start gap-8 text-left">
            <Badge variant="brand">AI-Powered Interview Platform</Badge>
            <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              <span className="text-brand-500">Smarter Interviews.</span>{" "}
              Stronger Hiring Decisions.
            </h1>
            <p className="max-w-lg text-lg text-muted">
              HireVoice helps hiring teams run consistent, structured AI interviews
              at scale — and gives candidates a simple, guided way to take
              part.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button href={siteConfig.staffLoginHref} size="lg">
                Staff Login
              </Button>
              <Button href={siteConfig.candidateAccessHref} variant="dark" size="lg">
                Candidate Access
              </Button>
            </div>
          </div>

          <div className="relative hidden lg:block" aria-hidden>
            <div className="absolute -inset-6 -z-10 rounded-3xl bg-surface-muted" />
            <Card className="w-full max-w-md hover:shadow-sm">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <span className="text-sm font-medium text-foreground">
                  Live Interview Session
                </span>
                <Badge variant="success">In progress</Badge>
              </div>
              <div className="flex h-20 items-end gap-1.5 py-6">
                {waveform.map((height, index) => (
                  <span
                    key={index}
                    className={`flex-1 rounded-full ${
                      index === 5 ? "bg-brand-500" : "bg-border"
                    }`}
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
              <div className="flex flex-col gap-2.5">
                <div className="h-2.5 w-full rounded-full bg-surface-muted" />
                <div className="h-2.5 w-4/5 rounded-full bg-surface-muted" />
                <div className="h-2.5 w-3/5 rounded-full bg-surface-muted" />
              </div>
            </Card>
          </div>
        </Container>
      </section>

      <section id="platform" className="border-t border-border bg-surface-muted py-24">
        <Container>
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground">
              Everything hiring teams need
            </h2>
            <p className="mt-3 text-muted">
              A single platform for structuring, running, and reviewing interviews.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title} className="">
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-brand-50">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />
                </span>
                <h3 className="text-lg font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm text-muted">{feature.description}</p>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      <section id="how-it-works" className="bg-white dark:bg-background py-24">
        <Container>
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground">
              How it works
            </h2>
            <p className="mt-3 text-muted">
              From setup to decision in three simple steps.
            </p>
          </div>
          <div className="grid gap-8 sm:grid-cols-3">
            {steps.map((step) => (
              <div key={step.number} className="flex flex-col gap-3">
                <span className="text-sm font-semibold text-brand-500">
                  {step.number}
                </span>
                <h3 className="text-lg font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="text-sm text-muted">{step.description}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="for-teams" className="bg-dark-section py-24">
        <Container className="flex flex-col items-center gap-6 text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Ready to run your first AI interview?
          </h2>
          <p className="max-w-xl text-white/60">
            Staff can sign in to set up an interview, or candidates can enter
            their access details to get started right away.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button href={siteConfig.staffLoginHref} size="lg">
              Staff Login
            </Button>
            <Button href={siteConfig.candidateAccessHref} variant="secondary" size="lg">
              Candidate Access
            </Button>
          </div>
        </Container>
      </section>
    </>
  );
}
