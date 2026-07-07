'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  AppShell,
  pageHeaderClassName,
  pageMainClassName,
  pageTitleClassName,
} from '@/components/AppShell';
import {
  createChatSessionId,
  deleteChatSession,
  extractTextMessages,
  getChatSession,
  loadChatSessions,
  storedMessagesToUi,
  upsertChatSession,
  type StoredChatMessage,
  type StoredChatSession,
} from '@/lib/advisor-chat-history';
import {
  getLatestDisplayToolParts,
  shouldShowThinkingIndicator,
} from '@/lib/advisor-message-parts';
import { formatMonthLabel, currentMonth } from '@/lib/month';
import { useMediaQuery } from '@/lib/use-media-query';

import { ChatHistoryPanel } from './ChatHistoryPanel';
import { ChatInput } from './ChatInput';
import { ChatMessage } from './ChatMessage';
import { ChatThinkingIndicator } from './ChatThinkingIndicator';
import { GenerativeUIPanel } from './GenerativeUIPanel';
import { SuggestedPrompts } from './SuggestedPrompts';

/** Hidden user message that triggers the categorization onboarding flow. */
export const CATEGORIZATION_ONBOARDING_MESSAGE =
  'Please check for uncategorized transactions this month, propose categories, and help me review them.';

type AdvisorChatSessionProps = {
  sessionId: string;
  initialMessages: ReturnType<typeof storedMessagesToUi>;
  shouldStartCategorization: boolean;
  onPersist: (sessionId: string, messages: StoredChatMessage[]) => void;
};

/** Active advisor chat wired to useChat for a single session. */
function AdvisorChatSession({
  sessionId,
  initialMessages,
  shouldStartCategorization,
  onPersist,
}: AdvisorChatSessionProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const hasStartedCategorization = useRef(false);
  const isWide = useMediaQuery('(min-width: 768px)');
  const { messages, sendMessage, status, error } = useChat({
    id: sessionId,
    messages: initialMessages,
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

  useEffect(() => {
    if (status !== 'ready') {
      return;
    }

    const stored = extractTextMessages(messages, {
      excludeTexts: [CATEGORIZATION_ONBOARDING_MESSAGE],
    });
    if (stored.length === 0) {
      return;
    }

    onPersist(sessionId, stored);
  }, [messages, onPersist, sessionId, status]);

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
    <>
      {showPanel && (
        <GenerativeUIPanel parts={panelParts} toolCallbacks={toolCallbacks} />
      )}

      <div
        className={`flex min-h-0 flex-1 flex-col md:min-w-0 ${
          showPanel ? '' : 'md:mx-auto md:max-w-3xl'
        }`}
      >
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
    </>
  );
}

/** Resolves session state from localStorage after client mount. */
function useInitialChatState() {
  const [state, setState] = useState<{
    sessions: StoredChatSession[];
    activeSessionId: string;
    initialMessages: ReturnType<typeof storedMessagesToUi>;
  } | null>(null);

  useEffect(() => {
    const sessions = loadChatSessions();
    const activeSessionId = sessions[0]?.id ?? createChatSessionId();
    const session = sessions.find(item => item.id === activeSessionId);

    setState({
      sessions,
      activeSessionId,
      initialMessages: storedMessagesToUi(session?.messages ?? []),
    });
  }, []);

  return state;
}

/** Advisor chat page with streaming LLM responses, generative tool UI, and local history. */
export function AdvisorPage() {
  const searchParams = useSearchParams();
  const shouldStartCategorization = searchParams.get('categorize') === '1';
  const initial = useInitialChatState();
  const [sessions, setSessions] = useState<StoredChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [initialMessages, setInitialMessages] = useState<
    ReturnType<typeof storedMessagesToUi>
  >([]);

  useEffect(() => {
    if (!initial) {
      return;
    }

    setSessions(initial.sessions);
    setActiveSessionId(initial.activeSessionId);
    setInitialMessages(initial.initialMessages);
  }, [initial]);

  const handlePersist = useCallback((sessionId: string, storedMessages: StoredChatSession['messages']) => {
    setSessions(upsertChatSession(sessionId, storedMessages));
  }, []);

  const switchSession = useCallback((sessionId: string) => {
    const session = getChatSession(sessionId);
    setActiveSessionId(sessionId);
    setInitialMessages(storedMessagesToUi(session?.messages ?? []));
  }, []);

  const startNewChat = useCallback(() => {
    const current = getChatSession(activeSessionId);
    if (!current || current.messages.length === 0) {
      return;
    }

    const nextId = createChatSessionId();
    setActiveSessionId(nextId);
    setInitialMessages([]);
  }, [activeSessionId]);

  const handleDeleteSession = useCallback(
    (sessionId: string) => {
      const nextSessions = deleteChatSession(sessionId);
      setSessions(nextSessions);

      if (sessionId !== activeSessionId) {
        return;
      }

      if (nextSessions.length > 0) {
        switchSession(nextSessions[0].id);
        return;
      }

      const nextId = createChatSessionId();
      setActiveSessionId(nextId);
      setInitialMessages([]);
    },
    [activeSessionId, switchSession],
  );

  if (!initial || !activeSessionId) {
    return (
      <AppShell>
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-sm text-muted">
          Loading chats…
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <ChatHistoryPanel
          open={historyOpen}
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelect={switchSession}
          onDelete={handleDeleteSession}
          onNewChat={startNewChat}
          onClose={() => setHistoryOpen(false)}
        />

        <div className="flex min-h-0 flex-1 flex-col">
          <header className={pageHeaderClassName}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className={pageTitleClassName}>Advisor</h1>
                <p className="mt-1 text-sm text-muted md:mt-2 md:text-base">
                  {formatMonthLabel(currentMonth())}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={startNewChat}
                  className="rounded-lg border border-border px-3 py-1.5 text-sm text-foreground hover:bg-card"
                >
                  New
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="rounded-lg border border-border px-3 py-1.5 text-sm text-foreground hover:bg-card"
                >
                  History
                </button>
              </div>
            </div>
          </header>

          <AdvisorChatSession
            key={activeSessionId}
            sessionId={activeSessionId}
            initialMessages={initialMessages}
            shouldStartCategorization={shouldStartCategorization}
            onPersist={handlePersist}
          />
        </div>
      </div>
    </AppShell>
  );
}
