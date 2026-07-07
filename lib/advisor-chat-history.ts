import type { UIMessage } from 'ai';

const STORAGE_KEY = 'theoretical-advisor-chats';

/** A single persisted chat message (text only). */
export type StoredChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
};

/** A persisted advisor chat session. */
export type StoredChatSession = {
  id: string;
  title: string;
  updatedAt: string;
  messages: StoredChatMessage[];
};

type ChatHistoryStore = {
  sessions: StoredChatSession[];
};

/** Returns true when running in a browser with localStorage. */
function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

/** Reads the full chat history store from localStorage. */
export function loadChatSessions(): StoredChatSession[] {
  if (!canUseStorage()) {
    return [];
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as ChatHistoryStore;
    if (!Array.isArray(parsed.sessions)) {
      return [];
    }

    return parsed.sessions.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  } catch {
    return [];
  }
}

/** Persists the chat history store to localStorage. */
function saveChatSessions(sessions: StoredChatSession[]): void {
  if (!canUseStorage()) {
    return;
  }

  const payload: ChatHistoryStore = { sessions };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

/** Extracts user/assistant text from UI messages, skipping hidden onboarding text. */
export function extractTextMessages(
  messages: UIMessage[],
  options: { excludeTexts?: string[] } = {},
): StoredChatMessage[] {
  const exclude = new Set(options.excludeTexts ?? []);

  return messages.flatMap(message => {
    if (message.role !== 'user' && message.role !== 'assistant') {
      return [];
    }

    const text = message.parts
      .filter(part => part.type === 'text')
      .map(part => part.text)
      .join('')
      .trim();

    if (!text || exclude.has(text)) {
      return [];
    }

    return [{ id: message.id, role: message.role, text }];
  });
}

/** Converts stored text messages back into UI messages for useChat. */
export function storedMessagesToUi(messages: StoredChatMessage[]): UIMessage[] {
  return messages.map(message => ({
    id: message.id,
    role: message.role,
    parts: [{ type: 'text', text: message.text }],
  }));
}

/** Derives a session title from the first user message. */
export function deriveChatTitle(messages: StoredChatMessage[]): string {
  const firstUser = messages.find(message => message.role === 'user');
  if (!firstUser) {
    return 'New chat';
  }

  const trimmed = firstUser.text.trim();
  if (trimmed.length <= 48) {
    return trimmed;
  }

  return `${trimmed.slice(0, 45).trimEnd()}…`;
}

/** Generates a UUID v4, with a fallback when crypto.randomUUID is unavailable. */
function generateUuid(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

/** Creates a new empty session id. */
export function createChatSessionId(): string {
  return generateUuid();
}

/** Upserts a session with text-only messages. */
export function upsertChatSession(
  sessionId: string,
  messages: StoredChatMessage[],
): StoredChatSession[] {
  if (messages.length === 0) {
    return loadChatSessions();
  }

  const sessions = loadChatSessions();
  const existing = sessions.find(session => session.id === sessionId);
  const nextSession: StoredChatSession = {
    id: sessionId,
    title: deriveChatTitle(messages),
    updatedAt: new Date().toISOString(),
    messages,
  };

  const withoutCurrent = sessions.filter(session => session.id !== sessionId);
  const next = [nextSession, ...withoutCurrent];
  saveChatSessions(next);
  return next;
}

/** Deletes a session by id. */
export function deleteChatSession(sessionId: string): StoredChatSession[] {
  const next = loadChatSessions().filter(session => session.id !== sessionId);
  saveChatSessions(next);
  return next;
}

/** Returns a session by id, if it exists. */
export function getChatSession(
  sessionId: string,
): StoredChatSession | undefined {
  return loadChatSessions().find(session => session.id === sessionId);
}
