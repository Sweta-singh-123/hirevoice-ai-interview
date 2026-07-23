type FormStatusBannerProps = {
  variant: "success" | "error";
  message: string;
};

export function FormStatusBanner({ variant, message }: FormStatusBannerProps) {
  const styles =
    variant === "success"
      ? "border-green-200 bg-green-50 text-green-800"
      : "border-brand-200 bg-brand-50 text-brand-700";

  return (
    <div role="status" className={`rounded-lg border px-4 py-3 text-sm font-medium ${styles}`}>
      {message}
    </div>
  );
}
