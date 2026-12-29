import type { Metadata } from "next";
import { DemoLogin } from "@/components/ui/DemoLogin";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/layout/Logo";
import { StaffLoginForm } from "@/components/auth/StaffLoginForm";
import { isDatabaseConfigured } from "@/server/env";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Staff Login | ${siteConfig.fullName}`,
  description: "Sign in to manage interviews and review candidate results.",
};

export default function StaffLoginPage() {
  const dbConfigured = isDatabaseConfigured();
  return (
    <section className="flex flex-1 items-center justify-center bg-surface-muted py-16">
      <Container className="flex justify-center">
        <Card className="w-full max-w-md hover:shadow-sm">
          <div className="mb-6 flex flex-col items-center gap-4 text-center">
            <Logo size="lg" />
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Staff Login
              </h1>
              <p className="mt-1 text-sm text-muted">
                Sign in to create and manage interviews.
              </p>
            </div>
          </div>

          <StaffLoginForm dbConfigured={dbConfigured} />
          <DemoLogin email="riya.sharma@hirevoice.example" password="DemoStaff-2026" />
        </Card>
      </Container>
    </section>
  );
}
