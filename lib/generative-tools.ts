import { advisorTools } from './advisor-tools';

/**
 * Read-only subset of advisor tools for the generative HTML tab.
 * Excludes write tools so the LLM cannot mutate the budget from this route.
 */
export const generativeTools = Object.fromEntries(
  Object.entries(advisorTools).filter(([name]) => name !== 'applyCategorizations'),
) as Omit<typeof advisorTools, 'applyCategorizations'>;
