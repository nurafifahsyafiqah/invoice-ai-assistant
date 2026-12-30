import test from 'node:test';
import assert from 'node:assert/strict';
import { createAssistant } from '../src/assistant.js';
import { loadConfig } from '../src/config.js';
import { answerQuestion, NOT_FOUND } from '../src/answer.js';
import { createLocalEmbedder, createVoyageEmbedder } from '../src/embeddings.js';
import { chunkMarkdown, cosine, createVectorStore } from '../src/vector-store.js';

test('cosine similarity', () => {
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([1, 0], [0, 1]), 0);
  assert.equal(cosine([0, 0], [1, 0]), 0);
});
test('each section is one chunk with its heading', () => {
  assert.deepEqual(chunkMarkdown('# Limits\n\nOne.\n\nTwo.\n\n# Terms\n\nThree.'), ['Limits: One. Two.', 'Terms: Three.']);
});
test('a question about a limit finds the full set of limits', async () => {
  const assistant = await createAssistant(loadConfig({}));
  assert.match((await assistant.ask('Who approves RM 30,000?')).answer, /up to RM 50,000 need finance approval/);
});

async function store() {
  const s = createVectorStore(createLocalEmbedder());
  await s.add('policy', ['Director approval above RM 50,000.', 'Payment run every Thursday.']);
  return s;
}
test('search returns the most relevant chunk first', async () => {
  assert.match((await (await store()).search('when is the payment run?'))[0].text, /Thursday/);
});
test('an unrelated question never reaches the model', async () => {
  const claude = { createMessage: () => assert.fail('should not be called') };
  assert.equal((await answerQuestion({ question: 'capital of France', store: await store(), claude })).answer, NOT_FOUND);
});
test('made-up citations are removed', async () => {
  const claude = { createMessage: async () => ({ content: [{ type: 'text', text: 'Thursday [1][9]' }] }) };
  assert.equal((await answerQuestion({ question: 'payment run', store: await store(), claude })).answer, 'Thursday [1]');
});
test('Voyage request and result order', async () => {
  let sent;
  const fetchFn = async (url, options) => {
    sent = JSON.parse(options.body);
    return Response.json({ data: [{ index: 1, embedding: [2] }, { index: 0, embedding: [1] }] });
  };
  const embedder = createVoyageEmbedder({ apiKey: 'test', model: 'm', fetchFn });
  assert.deepEqual(await embedder.embed(['a', 'b'], 'document'), [[1], [2]]);
  assert.deepEqual(sent, { input: ['a', 'b'], model: 'm', input_type: 'document' });
});
