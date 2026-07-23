type RowActionProps = {
  label: string;
};

export function RowAction({ label }: RowActionProps) {
  return (
    <button
      type="button"
      disabled
      title="Detail view isn't part of this UI phase yet"
      className="cursor-not-allowed text-sm font-medium text-muted/50"
    >
      {label}
    </button>
  );
}
