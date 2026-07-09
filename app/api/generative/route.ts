import {
  convertToModelMessages,
  isStepCount,
  streamText,
  type UIMessage,
} from 'ai';

import { generativeSystemPrompt } from '@/lib/generative-prompt';
import { advisorTools } from '@/lib/advisor-tools';
import { getLemonadeModel } from '@/lib/lemonade';

export const maxDuration = 60;

/**
 * Streams a generative UI response with tool calling.
 * The LLM generates React components that render in a sandboxed iframe.
 */
export async function POST(request: Request) {
  try {
    const { messages }: { messages: UIMessage[] } = await request.json();

    const result = streamText({
      model: getLemonadeModel(),
      instructions: generativeSystemPrompt(),
      messages: await convertToModelMessages(messages),
      tools: advisorTools,
      stopWhen: isStepCount(8),
    });

    // Return a stream of UI messages that includes tool parts and text
    return result.toUIMessageStreamResponse({
      originalMessages: messages,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate response';
    return Response.json({ error: message }, { status: 500 });
  }
}
