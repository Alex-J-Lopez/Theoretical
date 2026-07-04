'use client';

import type { ChatStatus } from 'ai';

type ChatInputProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  status: ChatStatus;
};

/** Sticky chat input with Enter-to-send and streaming disabled state. */
export function ChatInput({
  value,
  onChange,
  onSubmit,
  status,
}: ChatInputProps) {
  const isStreaming = status === 'streaming' || status === 'submitted';

  /** Submits the form unless empty or a response is streaming. */
  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!value.trim() || isStreaming) {
      return;
    }
    onSubmit();
  }

  /** Sends on Enter; Shift+Enter inserts a newline. */
  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!value.trim() || isStreaming) {
        return;
      }
      onSubmit();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-border bg-background px-4 py-3 md:px-8 md:py-4"
    >
      <div className="flex items-end gap-2">
        <textarea
          value={value}
          onChange={event => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={isStreaming ? 'Advisor is responding…' : 'Ask your advisor…'}
          rows={1}
          disabled={isStreaming}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted focus:border-mint disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isStreaming || !value.trim()}
          className="flex min-w-[4.5rem] items-center justify-center rounded-xl bg-mint px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {isStreaming ? (
            <span className="flex items-center gap-1" aria-label="Sending">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white" />
            </span>
          ) : (
            'Send'
          )}
        </button>
      </div>
    </form>
  );
}
