'use client';

import { FormEvent } from 'react';

type GenerativeChatInputProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

/** Chat input for the generative HTML UI tab. */
export function GenerativeChatInput({
  value,
  onChange,
  onSubmit,
  disabled = false,
  placeholder = 'Ask for a custom budget UI…',
}: GenerativeChatInputProps) {
  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit(value);
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="flex-1 rounded-lg border border-border bg-background px-4 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-mint"
      />
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        className="rounded-lg bg-mint px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
      >
        Generate
      </button>
    </form>
  );
}
