'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  AppShell,
  pageHeaderClassName,
  pageMainClassName,
  pageTitleClassName,
} from '@/components/AppShell';
import {
  getLatestDisplayToolParts,
  shouldShowThinkingIndicator,
} from '@/lib/advisor-message-parts';
import { formatMonthLabel, currentMonth } from '@/lib/month';
import { useMediaQuery } from '@/lib/use-media-query';

import { ChatInput } from './ChatInput';
import { ChatMessage } from './ChatMessage';
import { ChatThinkingIndicator } from './ChatThinkingIndicator';
import { GenerativeUIPanel } from './GenerativeUIPanel';
import { SuggestedPrompts } from './SuggestedPrompts';

/** Hidden user message that triggers the categorization onboarding flow. */
export const CATEGORIZATION_ONBOARDING_MESSAGE =
  'Please check for uncategorized transactions this month, propose categories, and help me review them.';

/** Advisor chat page with streaming LLM responses and generative tool UI. */
export function AdvisorPage() {
  const searchParams = useSearchParams();
  const shouldStartCategorization = searchParams.get('categorize') === '1';
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const hasStartedCategorization = useRef(false);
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

  const toolCallbacks = useMemo(
    () => ({
      onSendMessage: (text: string) => {
        if (status === 'streaming' || status === 'submitted') {
          return;
        }
        sendMessage({ text });
      },
    }),
    [sendMessage, status],
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, status]);

  /** Starts categorization only when opened from the sync notification. */
  useEffect(() => {
    if (!shouldStartCategorization || hasStartedCategorization.current) {
      return;
    }
    hasStartedCategorization.current = true;

    void fetch('/api/categorization/notifications', { method: 'DELETE' }).finally(
      () => {
        sendMessage({ text: CATEGORIZATION_ONBOARDING_MESSAGE });
      },
    );
  }, [sendMessage, shouldStartCategorization]);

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
    <AppShell>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {showPanel && (
          <GenerativeUIPanel parts={panelParts} toolCallbacks={toolCallbacks} />
        )}

        <div
          className={`flex min-h-0 flex-1 flex-col md:min-w-0 ${
            showPanel ? '' : 'md:mx-auto md:max-w-3xl'
          }`}
        >
          <header className={pageHeaderClassName}>
            <h1 className={pageTitleClassName}>Advisor</h1>
            <p className="mt-1 text-sm text-muted md:mt-2 md:text-base">
              {formatMonthLabel(currentMonth())}
            </p>
          </header>

          <main className={pageMainClassName}>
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
              {messages.map(message => {
                const isOnboardingUserMessage =
                  message.role === 'user' &&
                  message.parts.some(
                    part =>
                      part.type === 'text' &&
                      part.text === CATEGORIZATION_ONBOARDING_MESSAGE,
                  );

                if (isOnboardingUserMessage) {
                  return null;
                }

                return (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    hideToolParts={isWide}
                    toolCallbacks={toolCallbacks}
                  />
                );
              })}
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
        </div>
      </div>
    </AppShell>
  );
}
