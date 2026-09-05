type ProgressBarProps = {
  /** Fraction filled, 0..1 (values are clamped). */
  value: number;
  /** Tailwind classes for the fill bar. Defaults to foreground. */
  fillClassName?: string;
  /** Tailwind classes for track height. Defaults to h-1.5. */
  className?: string;
};

/** Thin rounded progress bar used by the budget hero cards and envelope cards. */
export function ProgressBar({
  value,
  fillClassName = 'bg-foreground',
  className = 'h-1.5',
}: ProgressBarProps) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={`w-full overflow-hidden rounded-full bg-border ${className}`}
    >
      <div
        className={`h-full rounded-full ${fillClassName}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
