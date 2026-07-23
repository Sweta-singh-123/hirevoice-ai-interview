import { Card } from "@/components/ui/Card";

type StatCardProps = {
  label: string;
  value: string;
  change?: string;
};

export function StatCard({ label, value, change }: StatCardProps) {
  return (
    <Card className="bg-white">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
        {value}
      </p>
      {change ? (
        <p className="mt-1 text-xs font-medium text-green-700">{change}</p>
      ) : null}
    </Card>
  );
}
