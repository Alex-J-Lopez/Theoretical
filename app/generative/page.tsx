'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useCallback, useMemo, useState } from 'react';

import {
  AppShell,
  pageHeaderClassName,
  pageMainClassName,
  pageTitleClassName,
} from '@/components/AppShell';
import { GenerativeChatInput } from '@/components/generative/GenerativeChatInput';
import { SandboxedHtmlFrame } from '@/components/generative/SandboxedHtmlFrame';
import {
  extractCaption,
  extractGeneratedHtml,
} from '@/lib/generative-html';

/**
 * Generative UI page: LLM fetches budget data via tools, then emits HTML
 * rendered in a sandboxed iframe.
 */
export default function GenerativePage() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: '/api/generative' }),
  });

  const isLoading = status === 'streaming' || status === 'submitted';

  function getMessageText(message: (typeof messages)[number]) {
    return message.parts
      .filter(part => part.type === 'text')
      .map(part => part.text)
      .join('\n');
  }

  const latestAssistant = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return messages[i];
    }
    return null;
  }, [messages]);

  const assistantText = latestAssistant ? getMessageText(latestAssistant) : '';
  const generatedHtml = assistantText
    ? extractGeneratedHtml(assistantText)
    : null;
  const caption = assistantText ? extractCaption(assistantText) : null;

  const submitMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isLoading) return;
      sendMessage({ text: trimmed });
      setInput('');
    },
    [isLoading, sendMessage],
  );

  return (
    <AppShell>
      <header className={pageHeaderClassName}>
        <h1 className={pageTitleClassName}>Generative</h1>
        <p className="mt-1 text-sm text-muted">
          Ask a budget question — builds a custom HTML answer UI.
        </p>
      </header>

      <main className={`${pageMainClassName} flex min-h-0 flex-1 flex-col gap-3`}>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          {messages.length === 0 && !isLoading && (
            <div className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center text-sm text-muted">
              Try “How am I doing this month?” or “Show groceries vs dining.”
            </div>
          )}

          {messages.map(message => {
            if (message.role === 'user') {
              return (
                <div
                  key={message.id}
                  className="ml-auto max-w-[85%] rounded-xl bg-mint/15 px-3 py-2 text-sm text-foreground"
                >
                  {getMessageText(message)}
                </div>
              );
            }
            return null;
          })}

          {isLoading && !generatedHtml && (
            <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted">
              Gathering data and building UI…
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-negative bg-negative/10 px-4 py-3 text-sm text-negative">
              {error.message}
            </div>
          )}

          {caption && !generatedHtml && (
            <p className="text-sm text-muted">{caption}</p>
          )}

          {generatedHtml && (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {caption && (
                <p className="border-b border-border px-4 py-3 text-sm text-muted">
                  {caption}
                </p>
              )}
              <SandboxedHtmlFrame html={generatedHtml} />
            </div>
          )}

          {!isLoading &&
            latestAssistant &&
            !generatedHtml &&
            assistantText.trim() && (
              <div className="whitespace-pre-wrap rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground">
                {assistantText}
              </div>
            )}
        </div>

        <GenerativeChatInput
          value={input}
          onChange={setInput}
          onSubmit={submitMessage}
          disabled={isLoading}
          placeholder="Ask for a custom budget UI…"
        />
      </main>
    </AppShell>
  );
}
