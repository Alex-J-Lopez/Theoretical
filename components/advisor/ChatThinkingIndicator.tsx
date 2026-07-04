type ChatThinkingIndicatorProps = {
  label?: string;
};

/** Animated placeholder shown while the advisor response is in progress. */
export function ChatThinkingIndicator({
  label = 'Thinking…',
}: ChatThinkingIndicatorProps) {
  return (
    <div className="flex justify-start" aria-live="polite" aria-busy="true">
      <div className="rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1" aria-hidden="true">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mint [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mint [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mint" />
          </span>
          <span className="text-sm text-muted">{label}</span>
        </div>
      </div>
    </div>
  );
}
