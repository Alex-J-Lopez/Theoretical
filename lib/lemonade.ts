import { createOpenAI } from '@ai-sdk/openai';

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

export function getLemonadeModel() {
  const { model, baseURL, apiKey } = getLemonadeConfig();
  const lemonade = createOpenAI({ baseURL, apiKey });
  // Use chat completions (/chat/completions), not the Responses API.
  // Local OpenAI-compatible servers like Lemonade may emit text-delta before
  // text-start on /responses, which breaks AI SDK UI message streaming.
  return lemonade.chat(model);
}
