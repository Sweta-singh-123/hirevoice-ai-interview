type UidPreviewProps = {
  uid: string | null;
};

export function UidPreview({ uid }: UidPreviewProps) {
  if (!uid) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-dashed border-border bg-surface-muted px-4 py-3">
        <span className="text-sm text-muted">
          No interview UID generated yet.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-brand-600">
          Interview UID
        </p>
        <p className="mt-0.5 font-mono text-lg font-semibold tracking-wide text-brand-700">
          {uid}
        </p>
      </div>
      <span className="rounded-full bg-white dark:bg-surface px-3 py-1 text-xs font-medium text-muted">
        Mock data — not saved
      </span>
    </div>
  );
}
