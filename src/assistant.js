import { readFile } from 'node:fs/promises';
import { runAgent } from './agent.js';
import { answerQuestion } from './answer.js';
import { createClaude } from './claude.js';
import { createLocalEmbedder, createVoyageEmbedder } from './embeddings.js';
import { extractOffline, extractWithClaude } from './extract.js';
import { applyPolicy, strictest } from './policy.js';
import { createRegistry } from './registry.js';
import { chunkMarkdown, createVectorStore } from './vector-store.js';

const dataFile = (name) => readFile(new URL(`../data/${name}`, import.meta.url), 'utf8');

const describe = (invoice, route) =>
  `Invoice ${invoice.invoiceNumber} from vendor ${invoice.vendor}, dated ${invoice.invoiceDate}, due ${invoice.dueDate}, ` +
  `total ${invoice.currency} ${invoice.total}, purchase order ${invoice.poNumber ?? 'none'}, approval route ${route}.`;

// Wires the pieces together. `claude` can be passed in, which is how tests fake it.
export async function createAssistant(config, { claude, embedder } = {}) {
  claude ??= config.anthropicKey ? createClaude({ apiKey: config.anthropicKey, model: config.anthropicModel }) : null;
  embedder ??= config.voyageKey
    ? createVoyageEmbedder({ apiKey: config.voyageKey, model: config.voyageModel })
    : createLocalEmbedder();

  const registry = createRegistry(JSON.parse(await dataFile('vendors.json')));
  const policyChunks = chunkMarkdown(await dataFile('policies/approval-policy.md'));
  const policyStore = createVectorStore(embedder); // policy only, for the agent
  const store = createVectorStore(embedder); // policy + invoices, for questions
  await policyStore.add('approval-policy.md', policyChunks);
  await store.add('approval-policy.md', policyChunks);

  return {
    mode: claude ? 'ai' : 'offline',
    embedder: embedder.name,

    async processInvoice(text) {
      const invoice = claude ? await extractWithClaude(claude, text) : extractOffline(text);
      const facts = {
        vendorApproved: registry.isApprovedVendor(invoice.vendor),
        isDuplicate: registry.isDuplicate(invoice),
      };
      registry.remember(invoice); // before any more awaits, so two quick submits cannot both pass
      const policy = applyPolicy(invoice, facts);

      let agent = null;
      let warning = null;
      if (claude) {
        try {
          agent = await runAgent({ claude, invoice, facts, policyStore });
        } catch (error) {
          console.error('Agent failed:', error.message);
          warning = 'The AI agent did not finish, so this route comes from the policy rules alone.';
        }
      }
      // Guardrail: the agent can make the route stricter, never looser.
      const route = agent ? strictest(policy.route, agent.route) : policy.route;
      if (!facts.isDuplicate && invoice.vendor && invoice.invoiceNumber) {
        try {
          await store.add(`invoice ${invoice.invoiceNumber}`, [describe(invoice, route)]);
        } catch (error) {
          console.error('Indexing failed:', error.message);
          warning = [warning, 'This invoice could not be added to search.'].filter(Boolean).join(' ');
        }
      }
      return { invoice, route, policy, agent, warning };
    },

    ask: (question) => answerQuestion({ question, store, claude }),
  };
}
