import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createAssistant } from './assistant.js';
import { loadConfig } from './config.js';

const MAX_BODY = 200_000;
const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function readJson(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send JSON.');
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) throw new HttpError(413, 'That is too large. The limit is 200 KB.');
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8')) ?? {};
  } catch {
    throw new HttpError(400, 'The request is not valid JSON.');
  }
}

function requireText(value, label, max) {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, `${label} is required.`);
  if (value.length > max) throw new HttpError(400, `${label} is too long.`);
  return value.trim();
}

async function samples() {
  const folder = new URL('../data/invoices/', import.meta.url);
  const names = (await readdir(folder)).filter((n) => n.endsWith('.txt')).sort();
  return Promise.all(names.map(async (name) => ({ name, text: await readFile(new URL(name, folder), 'utf8') })));
}

export function createApp(assistant) {
  const routes = {
    'GET /api/status': () => ({ mode: assistant.mode, embedder: assistant.embedder }),
    'GET /api/samples': samples,
    'POST /api/invoices': async (req) =>
      assistant.processInvoice(requireText((await readJson(req)).text, 'Invoice text', 50_000)),
    'POST /api/questions': async (req) =>
      assistant.ask(requireText((await readJson(req)).question, 'Question', 500)),
  };

  return createServer(async (req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, {
        'content-type': type,
        'content-security-policy': "default-src 'self'",
        'x-content-type-options': 'nosniff',
      });
      res.end(body);
    };
    try {
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && Object.hasOwn(STATIC, path)) {
        const [file, type] = STATIC[path];
        return send(200, type, await readFile(new URL(`../public/${file}`, import.meta.url)));
      }
      const name = `${req.method} ${path}`;
      if (!Object.hasOwn(routes, name)) throw new HttpError(404, 'Not found.');
      send(200, 'application/json', JSON.stringify(await routes[name](req)));
    } catch (error) {
      const known = error instanceof HttpError;
      if (!known) console.error(error); // details go to the log, not to the browser
      send(known ? error.status : 502, 'application/json', JSON.stringify({
        error: known ? error.message : 'The request could not be completed. Check the server log.',
      }));
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig();
  const assistant = await createAssistant(config);
  createApp(assistant).listen(config.port, config.host, () =>
    console.log(`http://localhost:${config.port} (${assistant.mode} mode, ${assistant.embedder} embeddings)`));
}
