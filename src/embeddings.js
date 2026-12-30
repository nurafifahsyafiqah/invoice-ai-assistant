import { postJson } from './http.js';

const STOP = new Set('a an and are as at be by can do does for from how i in is it its me my need needs of on or our that the there this to was what when which who will with you'.split(' '));

const stem = (word) => (word.length > 4 ? word.replace(/(ing|ed|es|s)$/, '') : word);
export const tokenize = (text) =>
  (text.toLowerCase().match(/[a-z0-9]+(?:[-/][a-z0-9]+)*/g) ?? []).filter((w) => !STOP.has(w)).map(stem);

function hash(word) {
  let h = 2166136261; // FNV-1a
  for (const char of word) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}

// Built-in vectors: count words into a fixed-size array. This matches words, not
// meaning, so "supplier" will not find "vendor". Good enough for a free demo.
export function createLocalEmbedder(size = 4096) {
  const embed = (text) => {
    const vector = new Array(size).fill(0);
    for (const word of tokenize(text)) vector[hash(word) % size] += 1;
    return vector.map(Math.sqrt);
  };
  return { name: 'local', minScore: 0.12, embed: async (texts) => texts.map(embed) };
}

// Real semantic embeddings from Voyage AI.
export function createVoyageEmbedder({ apiKey, model, fetchFn }) {
  return {
    name: 'voyage',
    minScore: 0.3, // starting point: tune it on your own questions
    async embed(texts, inputType) {
      const result = await postJson('https://api.voyageai.com/v1/embeddings', {
        fetchFn,
        headers: { authorization: `Bearer ${apiKey}` },
        body: { input: texts, model, input_type: inputType },
      });
      return result.data.sort((a, b) => a.index - b.index).map((item) => item.embedding);
    },
  };
}
