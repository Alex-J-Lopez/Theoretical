'use client';

import { useEffect, useState } from 'react';

type ReasoningDisclosureProps = {
  text: string;
  isStreaming?: boolean;
};

/**
 * Collapsible Thinking panel for assistant reasoning parts.
 * Opens while streaming and collapses when the reasoning block finishes.
 */
export function ReasoningDisclosure({
  text,
  isStreaming = false,
}: ReasoningDisclosureProps) {
  const [open, setOpen] = useState(isStreaming);

  useEffect(() => {
    setOpen(isStreaming);
  }, [isStreaming]);

  if (!text.trim()) {
    return null;
  }

  return (
    <div className="rounded-xl border border-border bg-background/60">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-muted"
        onClick={() => setOpen(current => !current)}
      >
        <span className="flex items-center gap-2">
          {isStreaming ? (
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="h-1 w-1 animate-bounce rounded-full bg-mint [animation-delay:-0.3s]" />
              <span className="h-1 w-1 animate-bounce rounded-full bg-mint [animation-delay:-0.15s]" />
              <span className="h-1 w-1 animate-bounce rounded-full bg-mint" />
            </span>
          ) : null}
          <span>{isStreaming ? 'Thinking…' : 'Thinking'}</span>
        </span>
        <span aria-hidden="true" className="text-xs">
          {open ? '▾' : '▸'}
        </span>
      </button>
      {open ? (
        <div className="max-h-64 overflow-y-auto border-t border-border px-3 py-2">
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-muted">
            {text}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
