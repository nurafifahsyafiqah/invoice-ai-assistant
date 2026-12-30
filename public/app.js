const $ = (id) => document.getElementById(id);
const ROUTES = { auto_approve: 'Approve automatically', manager: 'Manager approval', finance: 'Finance approval', director: 'Director approval', hold: 'On hold' };
const FIELDS = { vendor: 'Vendor', invoiceNumber: 'Invoice number', invoiceDate: 'Invoice date', dueDate: 'Due date', poNumber: 'Purchase order', currency: 'Currency', subtotal: 'Subtotal', tax: 'Tax', total: 'Total' };

// textContent only, never innerHTML: invoice text and AI output are untrusted.
function el(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}
function list(items) {
  const ul = document.createElement('ul');
  ul.append(...items.map((item) => el('li', item)));
  return ul;
}
async function api(path, body) {
  const response = await fetch(path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}
async function run(button, target, work) {
  button.disabled = true;
  target.replaceChildren(el('p', 'Working…', 'muted'));
  try { target.replaceChildren(...await work()); }
  catch (error) { target.replaceChildren(el('p', error.message, 'error')); }
  finally { button.disabled = false; }
}
const money = (value) => value.toLocaleString('en-MY', { minimumFractionDigits: 2 });

$('process').addEventListener('click', () => run($('process'), $('result'), async () => {
  const { invoice, route, policy, agent, warning } = await api('/api/invoices', { text: $('text').value });
  const nodes = [el('p', ROUTES[route], `route ${route}`), list(policy.reasons)];
  if (warning) nodes.push(el('p', warning, 'error'));
  if (agent) {
    nodes.push(el('p', `AI agent: ${ROUTES[agent.route]}. ${agent.explanation}`));
    if (agent.steps.length) nodes.push(el('p', `Tools used: ${agent.steps.map((s) => s.tool).join(', ')}`, 'muted'));
  }
  const dl = document.createElement('dl');
  for (const [key, label] of Object.entries(FIELDS)) {
    const value = invoice[key];
    dl.append(el('dt', label), el('dd', value === null ? 'Not found' : typeof value === 'number' ? money(value) : value));
  }
  return [...nodes, dl];
}));

$('ask').addEventListener('submit', (event) => {
  event.preventDefault();
  run(event.submitter ?? $('ask').querySelector('button'), $('answer'), async () => {
    const { answer, sources } = await api('/api/questions', { question: $('question').value });
    return [el('p', answer), ...(sources.length ? [el('p', 'Sources', 'muted'), list(sources.map((s, i) => `[${i + 1}] ${s.source}`))] : [])];
  });
});

const status = await api('/api/status');
$('mode').textContent = status.mode === 'ai' ? 'AI mode' : 'Offline demo: pattern matching, no AI. Add an API key for AI mode.';
const samples = await api('/api/samples');
$('sample').append(...samples.map((s, i) => new Option(s.name.replace('.txt', ''), i)));
$('sample').addEventListener('change', () => { $('text').value = samples[$('sample').value].text; });
$('text').value = samples[0].text;
