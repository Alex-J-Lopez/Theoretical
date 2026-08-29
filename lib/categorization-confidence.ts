import type { CategorizationConfidence } from './types';

/**
 * Maps a keep decision onto confidence and review-card flags.
 * LLM-validated keeps raise weak history to medium and clear needsUserInput.
 * Fallback keeps (LLM unavailable) preserve history confidence so low/none
 * guesses stay review-only instead of becoming one-click confirmable.
 */
export function resolveKeepOutcome(
  historyConfidence: CategorizationConfidence,
  options?: { fallback?: boolean },
): { confidence: CategorizationConfidence; needsUserInput: boolean } {
  if (options?.fallback) {
    const weak =
      historyConfidence === 'low' || historyConfidence === 'none';
    return {
      confidence: historyConfidence === 'none' ? 'low' : historyConfidence,
      needsUserInput: weak,
    };
  }

  const confidence =
    historyConfidence === 'low' || historyConfidence === 'none'
      ? ('medium' as const)
      : historyConfidence;
  return { confidence, needsUserInput: false };
}
