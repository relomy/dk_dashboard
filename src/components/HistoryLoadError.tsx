export default function HistoryLoadError({ error }: { error: unknown }) {
  if (!error) return null;
  const reason =
    error instanceof Error
      ? error.message
      : "Unable to load yesterday's manifest.";
  return (
    <p
      role="status"
      className="rounded-md border border-border bg-muted px-3 py-1.5 text-xs text-muted-foreground"
    >
      Load yesterday failed: {reason}
    </p>
  );
}
