"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { VerifyForm } from "@/components/candidate/VerifyForm";
import { Card } from "@/components/ui/Card";

const DEFAULT_ORG_ID = process.env.NEXT_PUBLIC_ORG_ID || "default";

function VerifyContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const challengeId = searchParams.get("challenge");
  const email = searchParams.get("email");

  if (!challengeId || !email) {
    return (
      <div className="text-center">
        <h2 className="text-xl font-semibold text-red-600 mb-2">Invalid Link</h2>
        <p className="text-slate-600 dark:text-slate-400 mb-4">
          This verification link is invalid or has expired.
        </p>
        <button
          onClick={() => router.push("/candidate/login")}
          className="text-red-600 hover:text-red-700 font-medium"
        >
          Back to login
        </button>
      </div>
    );
  }

  return (
    <VerifyForm
      challengeId={challengeId}
      email={email}
      organizationId={DEFAULT_ORG_ID}
      onSuccess={() => router.push("/candidate/dashboard")}
    />
  );
}

export default function VerifyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex w-12 h-12 bg-red-600 rounded-lg items-center justify-center text-white font-bold text-xl mb-4">
            E
          </div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            Verify Code
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Enter the verification code
          </p>
        </div>

        {/* Verify Card */}
        <Card className="p-6">
          <Suspense
            fallback={
              <div className="text-center text-slate-600 dark:text-slate-400">
                Loading...
              </div>
            }
          >
            <VerifyContent />
          </Suspense>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-slate-600 dark:text-slate-400 mt-6">
          © 2026 Enfec Solutions. All rights reserved.
        </p>
      </div>
    </div>
  );
}
