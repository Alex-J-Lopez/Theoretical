import { afterEach, describe, expect, it } from 'vitest';

import {
  injectEnableThinking,
  isLemonadeThinkingEnabled,
  rewriteCompletionPayload,
  rewriteSseDataLine,
} from './lemonade-reasoning';

describe('isLemonadeThinkingEnabled', () => {
  afterEach(() => {
    delete process.env.LEMONADE_ENABLE_THINKING;
  });

  it('is false by default', () => {
    delete process.env.LEMONADE_ENABLE_THINKING;
    expect(isLemonadeThinkingEnabled()).toBe(false);
  });

  it('accepts true/1/yes', () => {
    process.env.LEMONADE_ENABLE_THINKING = 'true';
    expect(isLemonadeThinkingEnabled()).toBe(true);
    process.env.LEMONADE_ENABLE_THINKING = '1';
    expect(isLemonadeThinkingEnabled()).toBe(true);
    process.env.LEMONADE_ENABLE_THINKING = 'YES';
    expect(isLemonadeThinkingEnabled()).toBe(true);
  });
});

describe('injectEnableThinking', () => {
  it('adds chat_template_kwargs.enable_thinking', () => {
    expect(injectEnableThinking({ model: 'x', stream: true })).toEqual({
      model: 'x',
      stream: true,
      chat_template_kwargs: { enable_thinking: true },
    });
  });

  it('preserves an existing enable_thinking value', () => {
    expect(
      injectEnableThinking({
        chat_template_kwargs: { enable_thinking: false, other: 1 },
      }),
    ).toEqual({
      chat_template_kwargs: { enable_thinking: false, other: 1 },
    });
  });
});

describe('rewriteCompletionPayload', () => {
  it('rewrites non-stream message.reasoning_content into think tags', () => {
    const { payload } = rewriteCompletionPayload({
      choices: [
        {
          message: {
            role: 'assistant',
            content: 'Answer',
            reasoning_content: 'Think hard',
          },
          finish_reason: 'stop',
        },
      ],
    });

    expect(payload).toEqual({
      choices: [
        {
          message: {
            role: 'assistant',
            content: '<think>Think hard</think>\nAnswer',
          },
          finish_reason: 'stop',
        },
      ],
    });
  });

  it('rewrites streaming reasoning deltas then closes on content', () => {
    let state = { thinkOpen: false };

    const first = rewriteCompletionPayload(
      {
        choices: [{ delta: { reasoning_content: 'Hmm' } }],
      },
      state,
    );
    state = first.state;
    expect(first.payload).toEqual({
      choices: [{ delta: { content: '<think>Hmm' } }],
    });
    expect(state.thinkOpen).toBe(true);

    const second = rewriteCompletionPayload(
      {
        choices: [{ delta: { reasoning_content: '…' } }],
      },
      state,
    );
    state = second.state;
    expect(second.payload).toEqual({
      choices: [{ delta: { content: '…' } }],
    });
    expect(state.thinkOpen).toBe(true);

    const third = rewriteCompletionPayload(
      {
        choices: [{ delta: { content: 'Done' } }],
      },
      state,
    );
    expect(third.payload).toEqual({
      choices: [{ delta: { content: '</think>Done' } }],
    });
    expect(third.state.thinkOpen).toBe(false);
  });

  it('closes think tags when finish_reason arrives while open', () => {
    const { payload, state } = rewriteCompletionPayload(
      {
        choices: [{ delta: {}, finish_reason: 'stop' }],
      },
      { thinkOpen: true },
    );

    expect(payload).toEqual({
      choices: [{ delta: { content: '</think>' }, finish_reason: 'stop' }],
    });
    expect(state.thinkOpen).toBe(false);
  });
});

describe('rewriteSseDataLine', () => {
  it('rewrites a reasoning SSE data line', () => {
    const result = rewriteSseDataLine(
      'data: {"choices":[{"delta":{"reasoning_content":"Hi"}}]}',
      { thinkOpen: false },
    );

    expect(result.state.thinkOpen).toBe(true);
    expect(JSON.parse(result.line.slice(5).trim())).toEqual({
      choices: [{ delta: { content: '<think>Hi' } }],
    });
  });

  it('prepends a closing think chunk before [DONE] when open', () => {
    const result = rewriteSseDataLine('data: [DONE]', { thinkOpen: true });
    expect(result.state.thinkOpen).toBe(false);
    expect(result.prependLines).toHaveLength(1);
    expect(result.line).toBe('data: [DONE]');
    expect(JSON.parse(result.prependLines![0].slice(5).trim())).toEqual({
      choices: [{ delta: { content: '</think>' }, finish_reason: null }],
    });
  });
});
