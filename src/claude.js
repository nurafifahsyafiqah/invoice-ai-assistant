import { postJson } from './http.js';

// A thin client for the Claude Messages API. No SDK, so every request is visible.
export function createClaude({ apiKey, model, fetchFn }) {
  return {
    createMessage({ system, messages, tools }) {
      return postJson('https://api.anthropic.com/v1/messages', {
        fetchFn,
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        body: { model, max_tokens: 8000, system, messages, ...(tools && { tools }) },
      });
    },
  };
}

export const textOf = (message) =>
  message.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();

export const toolCallsOf = (message) => message.content.filter((b) => b.type === 'tool_use');
