import { describe, expect, it } from 'vitest';

import { resolveKeepOutcome } from './categorization-confidence';

describe('resolveKeepOutcome', () => {
  it('raises weak history to medium when the LLM keeps it', () => {
    expect(resolveKeepOutcome('low')).toEqual({
      confidence: 'medium',
      needsUserInput: false,
    });
    expect(resolveKeepOutcome('none')).toEqual({
      confidence: 'medium',
      needsUserInput: false,
    });
  });

  it('leaves high and medium history confirmable after an LLM keep', () => {
    expect(resolveKeepOutcome('high')).toEqual({
      confidence: 'high',
      needsUserInput: false,
    });
    expect(resolveKeepOutcome('medium')).toEqual({
      confidence: 'medium',
      needsUserInput: false,
    });
  });

  it('does not upgrade weak history when review fell back', () => {
    expect(resolveKeepOutcome('low', { fallback: true })).toEqual({
      confidence: 'low',
      needsUserInput: true,
    });
    expect(resolveKeepOutcome('none', { fallback: true })).toEqual({
      confidence: 'low',
      needsUserInput: true,
    });
  });

  it('keeps strong history confirmable on fallback', () => {
    expect(resolveKeepOutcome('high', { fallback: true })).toEqual({
      confidence: 'high',
      needsUserInput: false,
    });
    expect(resolveKeepOutcome('medium', { fallback: true })).toEqual({
      confidence: 'medium',
      needsUserInput: false,
    });
  });
});
