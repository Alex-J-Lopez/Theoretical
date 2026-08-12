import type { ToolUIPart, UIMessage } from 'ai';

import { isAdvisorToolPart } from './advisor-tool-parts';

export type DisplayToolPart = {
  key: string;
  messageId: string;
  index: number;
  part: ToolUIPart;
};

/** Returns true when a message has content visible in the chat column. */
export function hasVisibleChatContent(
  message: UIMessage,
  hideToolParts: boolean,
): boolean {
  return message.parts.some(part => {
    if (part.type === 'text' || part.type === 'reasoning') {
      return part.text.trim().length > 0;
    }

    if (isAdvisorToolPart(part.type)) {
      return !hideToolParts;
    }

    return false;
  });
}

/**
 * Returns true when the advisor is working but nothing is shown in chat yet.
 * Covers the gap before the first token or tool part streams in.
 */
export function shouldShowThinkingIndicator(
  messages: UIMessage[],
  isBusy: boolean,
  hideToolParts: boolean,
): boolean {
  if (!isBusy) {
    return false;
  }

  if (messages.length === 0) {
    return true;
  }

  const lastMessage = messages[messages.length - 1];
  if (lastMessage.role === 'user') {
    return true;
  }

  return !hasVisibleChatContent(lastMessage, hideToolParts);
}

/**
 * Returns tool UI parts from the latest assistant message that has them.
 * Used to populate the desktop generative UI panel.
 */
export function getLatestDisplayToolParts(
  messages: UIMessage[],
): DisplayToolPart[] {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message.role !== 'assistant') {
      continue;
    }

    const toolParts: DisplayToolPart[] = [];

    message.parts.forEach((part, index) => {
      if (!isAdvisorToolPart(part.type)) {
        return;
      }

      toolParts.push({
        key: `${message.id}-tool-${index}`,
        messageId: message.id,
        index,
        part: part as ToolUIPart,
      });
    });

    if (toolParts.length > 0) {
      return toolParts;
    }
  }

  return [];
}
