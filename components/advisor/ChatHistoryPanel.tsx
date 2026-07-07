'use client';

import type { StoredChatSession } from '@/lib/advisor-chat-history';

type ChatHistoryPanelProps = {
  open: boolean;
  sessions: StoredChatSession[];
  activeSessionId: string;
  onSelect: (sessionId: string) => void;
  onDelete: (sessionId: string) => void;
  onNewChat: () => void;
  onClose: () => void;
};

/** Formats an ISO timestamp for the chat history list. */
function formatSessionDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

/** Slide-over panel listing previous advisor chats. */
export function ChatHistoryPanel({
  open,
  sessions,
  activeSessionId,
  onSelect,
  onDelete,
  onNewChat,
  onClose,
}: ChatHistoryPanelProps) {
  if (!open) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        aria-label="Close chat history"
        className="fixed inset-0 z-40 bg-foreground/20 md:bg-foreground/10"
        onClick={onClose}
      />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-border bg-background shadow-lg md:max-w-xs">
        <div className="flex items-center justify-between border-b border-border px-4 py-4">
          <h2 className="text-base font-semibold text-foreground">Chats</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-card"
          >
            Close
          </button>
        </div>

        <div className="border-b border-border px-4 py-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="w-full rounded-xl bg-mint px-4 py-2.5 text-sm font-medium text-white"
          >
            New chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {sessions.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">
              No previous chats yet. Start a conversation to save it here.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {sessions.map(session => {
                const isActive = session.id === activeSessionId;

                return (
                  <li key={session.id} className="flex items-stretch gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(session.id);
                        onClose();
                      }}
                      className={`min-w-0 flex-1 px-4 py-3 text-left transition-colors ${
                        isActive ? 'bg-mint/10' : 'hover:bg-card'
                      }`}
                    >
                      <p className="truncate text-sm font-medium text-foreground">
                        {session.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {formatSessionDate(session.updatedAt)} ·{' '}
                        {session.messages.length} message
                        {session.messages.length === 1 ? '' : 's'}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${session.title}`}
                      onClick={() => onDelete(session.id)}
                      className="shrink-0 px-3 text-sm text-muted hover:text-negative"
                    >
                      Delete
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
