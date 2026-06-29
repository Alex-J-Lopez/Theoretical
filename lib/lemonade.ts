import { createOpenAI } from '@ai-sdk/openai';

/** Reads Lemonade connection settings from environment variables. */
function getLemonadeConfig() {
  const model = process.env.LEMONADE_MODEL;
  if (!model) {
    throw new Error(
      'Missing LEMONADE_MODEL. Set it in .env.local to the model id exposed by Lemonade.',
    );
  }

  return {
    model,
    baseURL: process.env.LEMONADE_BASE_URL ?? 'http://127.0.0.1:13305/v1',
    apiKey: process.env.LEMONADE_API_KEY ?? 'not-needed',
  };
}

/**
 * Returns an AI SDK language model pointed at the local Lemonade server.
 * Uses chat completions (/chat/completions) for reliable streaming with the UI SDK.
 */
export function getLemonadeModel() {
  const { model, baseURL, apiKey } = getLemonadeConfig();
  const lemonade = createOpenAI({ baseURL, apiKey });
  return lemonade.chat(model);
}
