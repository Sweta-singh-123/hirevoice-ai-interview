import { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { LoginPage } from "@/components/candidate/LoginPage";
import { db } from "@/server/db";

export const metadata: Metadata = {
  title: "Candidate Login | Enfec",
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
          <div className="inline-flex w-12 h-12 bg-red-600 rounded-lg items-center justify-center text-white font-bold text-xl mb-4">
            E
          </div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            Enfec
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
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-slate-600 dark:text-slate-400 mt-6">
          © 2026 Enfec Solutions. All rights reserved.
        </p>
      </div>
    </div>
  );
}
