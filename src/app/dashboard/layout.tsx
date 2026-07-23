import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SessionProvider } from "@/components/providers/SessionProvider";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <SessionProvider>
      <DashboardShell>{children}</DashboardShell>
    </SessionProvider>
  );
}
