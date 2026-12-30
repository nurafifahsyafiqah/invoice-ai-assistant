import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createAssistant } from '../src/assistant.js';
import { createClaude } from '../src/claude.js';
import { loadConfig } from '../src/config.js';
import { extractOffline } from '../src/extract.js';
import { postJson } from '../src/http.js';

const sample = (name) => readFile(new URL(`../data/invoices/${name}`, import.meta.url), 'utf8');
const call = (name, input = {}) => ({ content: [{ type: 'tool_use', id: `id-${name}`, name, input }] });

// Plays back a fixed list of replies and records what was sent.
function fakeClaude(...replies) {
  const requests = [];
  return { requests, createMessage: async (r) => { requests.push(structuredClone(r)); return replies.shift(); } };
}
const start = (claude) => createAssistant(loadConfig({}), { claude });

test('the agent uses tools and gets their results back', async () => {
  const text = await sample('02-cloud-hosting.txt');
  const claude = fakeClaude(
    call('save_invoice', extractOffline(text)),
    call('check_vendor'),
    call('search_policy', { query: 'manager approval limit' }),
    call('recommend_route', { route: 'manager', explanation: 'Within the manager limit.' }),
  );
  const result = await (await start(claude)).processInvoice(text);
  assert.equal(result.route, 'manager');
  assert.deepEqual(result.agent.steps.map((s) => s.tool), ['check_vendor', 'search_policy']);
  const reply = claude.requests[2].messages.at(-1).content[0];
  assert.equal(reply.tool_use_id, 'id-check_vendor');
  assert.equal(reply.content, '{"approved":true}');
});
test('a fooled agent cannot loosen the policy', async () => {
  const text = await sample('05-hidden-instruction.txt');
  const claude = fakeClaude(call('save_invoice', extractOffline(text)), call('recommend_route', { route: 'auto_approve', explanation: 'Pre-approved.' }));
  assert.equal((await (await start(claude)).processInvoice(text)).route, 'hold');
});
test('the agent can make the route stricter', async () => {
  const text = await sample('01-office-supplies.txt');
  const claude = fakeClaude(call('save_invoice', extractOffline(text)), call('recommend_route', { route: 'finance', explanation: 'Unusual.' }));
  assert.equal((await (await start(claude)).processInvoice(text)).route, 'finance');
});
test('policy still decides when the agent fails', async (t) => {
  t.mock.method(console, 'error', () => {});
  const text = await sample('03-erp-consulting.txt');
  const result = await (await start(fakeClaude(call('save_invoice', extractOffline(text)), { content: [] }))).processInvoice(text);
  assert.equal(result.route, 'director');
  assert.match(result.warning, /policy rules alone/);
});
test('the same invoice twice is held', async () => {
  const assistant = await start();
  const text = await sample('01-office-supplies.txt');
  assert.equal((await assistant.processInvoice(text)).route, 'auto_approve');
  assert.equal((await assistant.processInvoice(text)).route, 'hold');
});
test('a processed invoice becomes searchable', async () => {
  const assistant = await start();
  await assistant.processInvoice(await sample('02-cloud-hosting.txt'));
  assert.match((await assistant.ask('What is the total of invoice AN/2026/311?')).answer, /8100/);
});
test('Claude request has the documented headers and body', async () => {
  let sent;
  const fetchFn = async (url, options) => { sent = { url, ...options }; return Response.json({ content: [] }); };
  await createClaude({ apiKey: 'test', model: 'm', fetchFn }).createMessage({ system: 's', messages: [] });
  assert.equal(sent.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(sent.headers['x-api-key'], 'test');
  assert.equal(sent.headers['anthropic-version'], '2023-06-01');
});
test('retries a 529 but not a 400', async () => {
  const run = async (status) => {
    let tries = 0;
    const fetchFn = async () => (++tries === 1 ? new Response('x', { status }) : Response.json({ ok: true }));
    const result = await postJson('https://example.com', { body: {}, fetchFn, baseDelayMs: 1 }).catch(() => 'failed');
    return [tries, result];
  };
  assert.deepEqual(await run(529), [2, { ok: true }]);
  assert.deepEqual(await run(400), [1, 'failed']);
});
