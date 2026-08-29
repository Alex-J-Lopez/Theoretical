import { isReasoningUIPart, type ToolUIPart, type UIMessage } from 'ai';

import { isAdvisorToolPart } from '@/lib/advisor-tool-parts';
import { hasVisibleChatContent } from '@/lib/advisor-message-parts';

import type { CategorizationReviewCallbacks } from './advisor-tool-callbacks';
import { MarkdownContent } from './MarkdownContent';
import { ReasoningDisclosure } from './ReasoningDisclosure';
import { ToolPart } from './ToolPart';

type ChatMessageProps = {
  message: UIMessage;
  hideToolParts?: boolean;
  toolCallbacks?: CategorizationReviewCallbacks;
};

/** Renders a single chat message bubble with text and tool parts. */
export function ChatMessage({
  message,
  hideToolParts = false,
  toolCallbacks,
}: ChatMessageProps) {
  const isUser = message.role === 'user';
  const hasVisibleContent = hasVisibleChatContent(message, hideToolParts);

  if (!hasVisibleContent) {
    return null;
  }

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[90%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-mint/15 text-foreground'
            : 'border border-border bg-card text-foreground'
        }`}
      >
        <div className="flex flex-col gap-3">
          {message.parts.map((part, index) => {
            if (part.type === 'text') {
              if (!part.text.trim()) {
                return null;
              }

              if (isUser) {
                return (
                  <p
                    key={`${message.id}-text-${index}`}
                    className="whitespace-pre-wrap text-sm leading-relaxed"
                  >
                    {part.text}
                  </p>
                );
              }

              return (
                <div key={`${message.id}-text-${index}`}>
                  <MarkdownContent content={part.text} />
                </div>
              );
            }

            if (!isUser && isReasoningUIPart(part)) {
              if (!part.text.trim()) {
                return null;
              }

              return (
                <ReasoningDisclosure
                  key={`${message.id}-reasoning-${index}`}
                  text={part.text}
                  isStreaming={part.state === 'streaming'}
                />
              );
            }

            if (isAdvisorToolPart(part.type)) {
              if (hideToolParts) {
                return null;
              }

              return (
                <ToolPart
                  key={`${message.id}-tool-${index}`}
                  part={part as ToolUIPart}
                  callbacks={toolCallbacks}
                />
              );
            }

            return null;
          })}
        </div>
      </div>
    </div>
  );
}
