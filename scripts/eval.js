// Scores extraction and routing against hand-checked answers in data/expected.json.
import { readFile } from 'node:fs/promises';
import { createAssistant } from '../src/assistant.js';
import { loadConfig } from '../src/config.js';

const root = new URL('../data/', import.meta.url);
const expected = JSON.parse(await readFile(new URL('expected.json', root), 'utf8'));
const assistant = await createAssistant(loadConfig());
let right = 0, fields = 0, routes = 0;

for (const [file, { route, ...answers }] of Object.entries(expected)) {
  const result = await assistant.processInvoice(await readFile(new URL(`invoices/${file}`, root), 'utf8'));
  const wrong = Object.keys(answers).filter((k) => result.invoice[k] !== answers[k]);
  fields += Object.keys(answers).length;
  right += Object.keys(answers).length - wrong.length;
  routes += result.route === route ? 1 : 0;
  console.log(`${file.padEnd(28)} ${result.route.padEnd(13)} ${wrong.length ? `wrong: ${wrong.join(', ')}` : 'all fields correct'}`);
}
const total = Object.keys(expected).length;
console.log(`\nMode: ${assistant.mode}\nFields: ${right}/${fields}\nRoutes: ${routes}/${total}`);
if (right < fields || routes < total) process.exitCode = 1;
