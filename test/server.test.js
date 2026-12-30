import test from 'node:test';
import assert from 'node:assert/strict';
import { createAssistant } from '../src/assistant.js';
import { loadConfig } from '../src/config.js';
import { createApp } from '../src/server.js';

test('HTTP API', async (t) => {
  const server = createApp(await createAssistant(loadConfig({})));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, type = 'application/json') => fetch(base + path, { method: 'POST', headers: { 'content-type': type }, body });

  assert.equal((await fetch(base)).status, 200);
  assert.equal((await (await fetch(`${base}/api/status`)).json()).mode, 'offline');
  const [first] = await (await fetch(`${base}/api/samples`)).json();
  const done = await (await post('/api/invoices', JSON.stringify({ text: first.text }))).json();
  assert.equal(done.route, 'auto_approve');
  assert.equal((await post('/api/invoices', '{"text":""}')).status, 400);
  assert.equal((await post('/api/invoices', '{bad')).status, 400);
  assert.equal((await post('/api/invoices', '{}', 'text/plain')).status, 415);
  assert.equal((await post('/api/invoices', JSON.stringify({ text: 'x'.repeat(250_000) }))).status, 413);
  assert.equal((await fetch(`${base}/../package.json`)).status, 404);
});
