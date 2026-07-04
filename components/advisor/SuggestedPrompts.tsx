'use client';

type SuggestedPromptsProps = {
  onSelect: (prompt: string) => void;
  disabled?: boolean;
};

const PROMPTS = [
  'How am I doing this month?',
  'How does this month compare to last month?',
  'How much is left for groceries?',
  "What's my budget health this month?",
  'Which envelopes am I overspending?',
  'Show my spending breakdown',
  'What are my account balances?',
  'Show recent transactions',
  'Compare groceries and dining',
  'What if I moved $50 from groceries to dining?',
  'How did I do last month?',
  'Suggest a category for Amazon',
];

/** Starter prompt chips shown before the first message. */
export function SuggestedPrompts({
  onSelect,
  disabled = false,
}: SuggestedPromptsProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        Suggested
      </p>
      <div className="flex flex-col gap-2">
        {PROMPTS.map(prompt => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="rounded-xl border border-border bg-card px-4 py-3 text-left text-sm text-foreground transition-colors hover:border-mint/40 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
