import { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { DemoLogin } from "@/components/ui/DemoLogin";
import { LoginPage } from "@/components/candidate/LoginPage";
import { db } from "@/server/db";

export const metadata: Metadata = {
  title: "Candidate Login | HireVoice",
  description: "Log in to your interview portal",
};

export default async function LoginPageLayout() {
  // Single-tenant deployment: resolve the one real Organization row rather
  // than relying on a NEXT_PUBLIC_ORG_ID env var that's easy to leave unset
  // (when unset it silently fell back to the literal string "default",
  // which never matches a real organization id and made every candidate
  // login fail with "Invalid email or password").
  const organization = await db.organization.findFirst({ select: { id: true } });
  const organizationId = organization?.id ?? "default";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-12 w-12 mb-4 inline-block" />
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            HireVoice
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Interview Portal
          </p>
        </div>

        {/* Login Card */}
        <Card className="p-6">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
              Welcome back
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sign in with the email and password your recruiter gave you.
            </p>
          </div>

          <LoginPage organizationId={organizationId} />
          <DemoLogin email="amara.chen@example.com" password="DemoCandidate-2026" />
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-slate-600 dark:text-slate-400 mt-6">
          © 2026 HireVoice. All rights reserved.
        </p>
      </div>
    </div>
  );
}
