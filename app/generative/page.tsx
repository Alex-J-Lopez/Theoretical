'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useCallback, useEffect, useState } from 'react';

import { SandboxedIframe } from '@/components/generative/SandboxedIframe';

/**
 * Generative UI page that streams responses from the LLM.
 * The LLM generates React code that renders in a sandboxed iframe.
 */
export default function GenerativePage() {
  const [generatedJSX, setGeneratedJSX] = useState<string | null>(null);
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

  /** Sends a message to the generative API. */
  const submitMessage = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    sendMessage({ text: trimmed });
    setInput('');
  }, [isLoading, sendMessage]);

  /** Process the latest message to extract JSX */
  useEffect(() => {
    if (messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.role === 'assistant') {
        const assistantText = lastMessage.parts
          .filter(part => part.type === 'text')
          .map(part => part.text)
          .join('\n');

        // Extract JSX from code blocks or use the full text
        const jsxMatch = assistantText.match(/```jsx\n([\s\S]*?)\n```/);
        const jsxCode = jsxMatch ? jsxMatch[1] : assistantText;
        setGeneratedJSX(jsxCode);
      }
    }
  }, [messages]);

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Chat Header */}
      <div className="border-b border-border bg-card p-4">
        <h1 className="text-xl font-bold">Generative UI</h1>
        <p className="text-sm text-muted">Ask the LLM to create a custom UI for your budget data</p>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`mb-4 rounded-lg p-4 ${
              message.role === 'user'
                ? 'bg-muted'
                : 'bg-card border border-border'
            }`}
          >
            <p className="text-sm">{getMessageText(message)}</p>
          </div>
        ))}

        {isLoading && (
          <div className="mb-4 rounded-lg border border-border bg-card p-4">
            <p className="text-sm text-muted">Generating UI...</p>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-negative bg-negative/10 p-4">
            <p className="text-sm text-negative">{error.message}</p>
          </div>
        )}
      </div>

      {/* Generated UI Preview */}
      {generatedJSX && (
        <div className="border-t border-border bg-card">
          <div className="border-b border-border p-4">
            <h2 className="font-semibold">Generated UI Preview</h2>
          </div>
          <SandboxedIframe jsxCode={generatedJSX} onError={(err) => console.error('Iframe error:', err)} />
        </div>
      )}

      {/* Chat Input */}
      {!generatedJSX && (
        <div className="border-t border-border bg-card p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMessage(input);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe the UI you want (e.g., 'show me how I'm doing')"
              className="flex-1 rounded-lg border border-border bg-background px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-mint"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-lg bg-mint px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              Generate
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
