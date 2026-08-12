import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai';

import { advisorSystemPrompt } from '@/lib/advisor-prompt';
import { advisorTools } from '@/lib/advisor-tools';
import { getLemonadeModel } from '@/lib/lemonade';

export const maxDuration = 240;

/**
 * Streams an advisor chat response with tool calling and generative UI parts.
 */
export async function POST(request: Request) {
  try {
    const { messages }: { messages: UIMessage[] } = await request.json();

    const result = streamText({
      model: getLemonadeModel(),
      instructions: advisorSystemPrompt(),
      messages: await convertToModelMessages(messages),
      tools: advisorTools,
      stopWhen: isStepCount(25),
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        originalMessages: messages,
        sendReasoning: true,
      }),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate response';
    return Response.json({ error: message }, { status: 500 });
  }
}
