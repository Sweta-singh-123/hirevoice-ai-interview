type FieldErrorProps = {
  children: string;
};

export function FieldError({ children }: FieldErrorProps) {
  return (
    <p role="alert" className="mt-1.5 text-xs font-medium text-brand-600">
      {children}
    </p>
  );
}
