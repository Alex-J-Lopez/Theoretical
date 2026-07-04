'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useEffect, useMemo, useRef, useState } from 'react';

import { getLatestDisplayToolParts, shouldShowThinkingIndicator } from '@/lib/advisor-message-parts';
import { formatMonthLabel, currentMonth } from '@/lib/month';
import { useMediaQuery } from '@/lib/use-media-query';

import { AppNav } from '@/components/AppNav';

import { ChatInput } from './ChatInput';
import { ChatMessage } from './ChatMessage';
import { ChatThinkingIndicator } from './ChatThinkingIndicator';
import { GenerativeUIPanel } from './GenerativeUIPanel';
import { SuggestedPrompts } from './SuggestedPrompts';

/** Advisor chat page with streaming LLM responses and generative tool UI. */
export function AdvisorPage() {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const isWide = useMediaQuery('(min-width: 768px)');
  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
  });

  const panelParts = useMemo(
    () => getLatestDisplayToolParts(messages),
    [messages],
  );
  const showPanel = isWide && panelParts.length > 0;
  const isBusy = status === 'streaming' || status === 'submitted';
  const showThinking = shouldShowThinkingIndicator(messages, isBusy, isWide);
  const thinkingLabel = status === 'submitted' ? 'Thinking…' : 'Working…';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, status]);

  /** Sends a message to the advisor API via AI SDK useChat. */
  function submitMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isBusy) {
      return;
    }
    sendMessage({ text: trimmed });
    setInput('');
  }

  return (
    <div
      className={`mx-auto flex min-h-full w-full flex-col bg-background ${
        showPanel ? 'md:max-w-5xl md:flex-row md:items-stretch' : 'max-w-[430px]'
      }`}
    >
      {showPanel && <GenerativeUIPanel parts={panelParts} />}

      <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-1 flex-col">
        <header className="border-b border-border px-4 py-5">
          <h1 className="text-xl font-semibold text-foreground">Advisor</h1>
          <p className="mt-1 text-sm text-muted">
            {formatMonthLabel(currentMonth())}
          </p>
        </header>

        <main className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {error && (
            <div className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-4">
              <p className="text-sm font-medium text-negative">
                Could not reach advisor
              </p>
              <p className="mt-1 text-sm text-muted">{error.message}</p>
            </div>
          )}

          {messages.length === 0 && (
            <SuggestedPrompts
              disabled={isBusy}
              onSelect={prompt => submitMessage(prompt)}
            />
          )}

          <div className="flex flex-col gap-4">
            {messages.map(message => (
              <ChatMessage
                key={message.id}
                message={message}
                hideToolParts={isWide}
              />
            ))}
            {showThinking && (
              <ChatThinkingIndicator label={thinkingLabel} />
            )}
          </div>
          <div ref={bottomRef} />
        </main>

        <ChatInput
          value={input}
          onChange={setInput}
          status={status}
          onSubmit={() => submitMessage(input)}
        />

        <AppNav />
      </div>
    </div>
  );
}
