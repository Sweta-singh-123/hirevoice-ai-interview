import Link from "next/link";

/** Shows the public demo login. Renders only when DEMO_MODE=true (the demo deployment). */
export function DemoLogin({ email, password }: { email: string; password: string }) {
  if (process.env.DEMO_MODE !== "true") return null;
  return (
    <div className="mt-6 rounded-lg border border-border bg-surface-muted p-4 text-center text-sm text-foreground">
      <p className="font-semibold">Demo login</p>
      <p className="mt-1">
        Email: <span className="font-mono">{email}</span>
      </p>
      <p>
        Password: <span className="font-mono">{password}</span>
      </p>
      <Link href="/demo-interview" className="mt-2 inline-block font-medium text-brand-600 hover:underline">
        Try the voice practice interview
      </Link>
    </div>
  );
}
