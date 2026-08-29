const THINK_OPEN = '<think>';
const THINK_CLOSE = '</think>';

/** Returns true when Lemonade thinking/reasoning bridging is enabled. */
export function isLemonadeThinkingEnabled(): boolean {
  const value = process.env.LEMONADE_ENABLE_THINKING?.trim().toLowerCase();
  return value === '1' || value === 'true' || value === 'yes';
}

type ChatCompletionDelta = {
  content?: string | null;
  reasoning_content?: string | null;
  [key: string]: unknown;
};

type ChatCompletionChoice = {
  delta?: ChatCompletionDelta;
  message?: {
    content?: string | null;
    reasoning_content?: string | null;
    [key: string]: unknown;
  };
  finish_reason?: string | null;
  [key: string]: unknown;
};

type ChatCompletionPayload = {
  choices?: ChatCompletionChoice[];
  [key: string]: unknown;
};

export type ReasoningRewriteState = {
  thinkOpen: boolean;
};

/**
 * Merges Lemonade chat_template_kwargs so reasoning models emit thinking.
 * Does not overwrite an existing enable_thinking value.
 */
export function injectEnableThinking(
  body: Record<string, unknown>,
): Record<string, unknown> {
  const existing = body.chat_template_kwargs;
  const kwargs =
    existing && typeof existing === 'object' && !Array.isArray(existing)
      ? { ...(existing as Record<string, unknown>) }
      : {};

  if (!('enable_thinking' in kwargs)) {
    kwargs.enable_thinking = true;
  }

  return {
    ...body,
    chat_template_kwargs: kwargs,
  };
}

/**
 * Rewrites one chat-completion JSON payload so reasoning_content becomes
 * tagged text inside content for extractReasoningMiddleware.
 */
export function rewriteCompletionPayload(
  payload: unknown,
  state: ReasoningRewriteState = { thinkOpen: false },
): { payload: unknown; state: ReasoningRewriteState } {
  if (!payload || typeof payload !== 'object') {
    return { payload, state };
  }

  const next = { ...(payload as ChatCompletionPayload) };
  if (!Array.isArray(next.choices) || next.choices.length === 0) {
    return { payload: next, state };
  }

  let nextState = state;
  const choices = next.choices.map((choice, index) => {
    if (index !== 0 || !choice || typeof choice !== 'object') {
      return choice;
    }

    const rewritten = { ...choice };

    if (rewritten.delta && typeof rewritten.delta === 'object') {
      const { delta, thinkOpen } = rewriteDelta(
        rewritten.delta,
        nextState.thinkOpen,
      );
      rewritten.delta = delta;
      nextState = { thinkOpen };

      if (
        rewritten.finish_reason != null &&
        nextState.thinkOpen &&
        !(
          typeof delta.content === 'string' &&
          delta.content.includes(THINK_CLOSE)
        )
      ) {
        rewritten.delta = {
          ...delta,
          content: `${THINK_CLOSE}${delta.content ?? ''}`,
        };
        nextState = { thinkOpen: false };
      }
    }

    if (rewritten.message && typeof rewritten.message === 'object') {
      rewritten.message = rewriteMessage(rewritten.message);
    }

    return rewritten;
  });

  return { payload: { ...next, choices }, state: nextState };
}

/** Rewrites a non-streaming assistant message object. */
function rewriteMessage(message: {
  content?: string | null;
  reasoning_content?: string | null;
  [key: string]: unknown;
}): typeof message {
  const reasoning =
    typeof message.reasoning_content === 'string'
      ? message.reasoning_content
      : '';
  if (!reasoning) {
    return message;
  }

  const content = typeof message.content === 'string' ? message.content : '';
  const { reasoning_content: _removed, ...rest } = message;
  return {
    ...rest,
    content: `${THINK_OPEN}${reasoning}${THINK_CLOSE}${content ? `\n${content}` : ''}`,
  };
}

/** Moves reasoning_content into tagged content on a streaming delta. */
function rewriteDelta(
  delta: ChatCompletionDelta,
  thinkOpen: boolean,
): { delta: ChatCompletionDelta; thinkOpen: boolean } {
  const reasoning =
    typeof delta.reasoning_content === 'string' ? delta.reasoning_content : '';
  const hasReasoning = reasoning.length > 0;
  const content = typeof delta.content === 'string' ? delta.content : '';
  const hasContent = content.length > 0;

  if (!hasReasoning && !hasContent) {
    const { reasoning_content: _removed, ...rest } = delta;
    if ('reasoning_content' in delta) {
      return { delta: rest, thinkOpen };
    }
    return { delta, thinkOpen };
  }

  const { reasoning_content: _removed, ...rest } = delta;
  let nextContent = '';
  let nextThinkOpen = thinkOpen;

  if (hasReasoning) {
    if (!nextThinkOpen) {
      nextContent += THINK_OPEN;
      nextThinkOpen = true;
    }
    nextContent += reasoning;
  }

  if (hasContent) {
    if (nextThinkOpen) {
      nextContent += THINK_CLOSE;
      nextThinkOpen = false;
    }
    nextContent += content;
  }

  return {
    delta: {
      ...rest,
      content: nextContent,
    },
    thinkOpen: nextThinkOpen,
  };
}

/** Rewrites a single SSE `data:` line; updates rewrite state. */
export function rewriteSseDataLine(
  line: string,
  state: ReasoningRewriteState,
): { line: string; state: ReasoningRewriteState; prependLines?: string[] } {
  if (!line.startsWith('data:')) {
    return { line, state };
  }

  const payloadText = line.slice(5).trimStart();
  if (!payloadText) {
    return { line, state };
  }

  if (payloadText === '[DONE]') {
    if (!state.thinkOpen) {
      return { line, state };
    }

    const closePayload = {
      choices: [{ delta: { content: THINK_CLOSE }, finish_reason: null }],
    };
    return {
      line,
      state: { thinkOpen: false },
      prependLines: [`data: ${JSON.stringify(closePayload)}`],
    };
  }

  try {
    const parsed = JSON.parse(payloadText) as unknown;
    const result = rewriteCompletionPayload(parsed, { ...state });
    return {
      line: `data: ${JSON.stringify(result.payload)}`,
      state: result.state,
    };
  } catch {
    return { line, state };
  }
}

/**
 * Custom fetch that enables Lemonade thinking and rewrites reasoning_content
 * into tagged content the AI SDK can extract.
 */
export function createLemonadeFetch(
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  return async (input, init) => {
    const nextInit = injectThinkingIntoRequest(init);
    const response = await baseFetch(input, nextInit);
    return rewriteLemonadeResponse(response);
  };
}

/** Injects enable_thinking into a chat-completions request body when present. */
function injectThinkingIntoRequest(
  init?: RequestInit,
): RequestInit | undefined {
  if (!init?.body || typeof init.body !== 'string') {
    return init;
  }

  try {
    const parsed = JSON.parse(init.body) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return init;
    }

    return {
      ...init,
      body: JSON.stringify(
        injectEnableThinking(parsed as Record<string, unknown>),
      ),
    };
  } catch {
    return init;
  }
}

/** Rewrites Lemonade SSE or JSON responses that carry reasoning_content. */
async function rewriteLemonadeResponse(response: Response): Promise<Response> {
  const contentType = response.headers.get('content-type') ?? '';

  if (contentType.includes('text/event-stream') && response.body) {
    return new Response(
      response.body.pipeThrough(createSseReasoningTransformStream()),
      {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      },
    );
  }

  if (contentType.includes('application/json')) {
    const payload = (await response.json()) as unknown;
    const { payload: rewritten } = rewriteCompletionPayload(payload);
    return new Response(JSON.stringify(rewritten), {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }

  return response;
}

/** SSE byte transform using rewriteSseDataLine for testable line handling. */
function createSseReasoningTransformStream(): TransformStream<
  Uint8Array,
  Uint8Array
> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  let state: ReasoningRewriteState = { thinkOpen: false };

  /** Emits rewritten SSE text, preserving line structure between events. */
  function rewriteChunkText(text: string, isFlush: boolean): string {
    buffer += text;
    const lines = buffer.split(/\r?\n/);
    if (!isFlush) {
      buffer = lines.pop() ?? '';
    } else {
      buffer = '';
    }

    const out: string[] = [];
    for (const line of lines) {
      const result = rewriteSseDataLine(line, state);
      state = result.state;
      if (result.prependLines) {
        out.push(...result.prependLines);
      }
      out.push(result.line);
    }

    return out.length > 0 ? `${out.join('\n')}\n` : '';
  }

  return new TransformStream({
    transform(chunk, controller) {
      const encoded = rewriteChunkText(
        decoder.decode(chunk, { stream: true }),
        false,
      );
      if (encoded) {
        controller.enqueue(encoder.encode(encoded));
      }
    },
    flush(controller) {
      const trailing = decoder.decode();
      const encoded = rewriteChunkText(trailing, true);
      if (encoded) {
        controller.enqueue(encoder.encode(encoded));
      }
    },
  });
}
