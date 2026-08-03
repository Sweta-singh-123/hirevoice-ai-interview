type FormStatusBannerProps = {
  variant: "success" | "error";
  message: string;
};

export function FormStatusBanner({ variant, message }: FormStatusBannerProps) {
  const styles =
    variant === "success"
      ? "border-green-200 dark:border-green-700 bg-green-50 dark:bg-green-950 text-green-800 dark:text-green-300"
      : "border-brand-200 dark:border-brand-700 bg-brand-50 dark:bg-brand-950 text-brand-700 dark:text-brand-300";

  return (
    <div role="status" className={`rounded-lg border px-4 py-3 text-sm font-medium ${styles}`}>
      {message}
    </div>
  );
}
