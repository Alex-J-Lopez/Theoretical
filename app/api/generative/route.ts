import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai';

import { generativeSystemPrompt } from '@/lib/generative-prompt';
import { generativeTools } from '@/lib/generative-tools';
import { getLemonadeModel } from '@/lib/lemonade';

export const maxDuration = 60;

/**
 * Streams a generative UI response: read-only tools, then HTML for the sandbox.
 */
export async function POST(request: Request) {
  try {
    const { messages }: { messages: UIMessage[] } = await request.json();

    const result = streamText({
      model: getLemonadeModel(),
      instructions: generativeSystemPrompt(),
      messages: await convertToModelMessages(messages),
      tools: generativeTools,
      stopWhen: isStepCount(8),
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        originalMessages: messages,
      }),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate response';
    return Response.json({ error: message }, { status: 500 });
  }
}
