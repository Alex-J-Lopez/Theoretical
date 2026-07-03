type ProgressBarProps = {
  percent: number;
  variant?: 'mint' | 'negative' | 'muted';
};

/** Horizontal progress bar for budget/spending visuals. */
export function ProgressBar({
  percent,
  variant = 'mint',
}: ProgressBarProps) {
  const width = Math.min(100, Math.max(0, percent));
  const colorClass =
    variant === 'negative'
      ? 'bg-negative'
      : variant === 'muted'
        ? 'bg-muted'
        : 'bg-mint';

  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
      <div
        className={`h-full rounded-full transition-all ${colorClass}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
