export function cosine(a, b) {
  let dot = 0, lengthA = 0, lengthB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    lengthA += a[i] ** 2;
    lengthB += b[i] ** 2;
  }
  return lengthA && lengthB ? dot / Math.sqrt(lengthA * lengthB) : 0;
}

// One chunk per section, so related rules (like all the approval limits) stay together.
export function chunkMarkdown(text) {
  return text
    .split(/^#+\s+/m)
    .map((section) => section.trim())
    .filter(Boolean)
    .map((section) => {
      const [heading, ...body] = section.split('\n');
      return `${heading}: ${body.join(' ').replace(/\s+/g, ' ').trim()}`;
    });
}

export function createVectorStore(embedder) {
  const items = [];
  return {
    async add(source, chunks) {
      const vectors = await embedder.embed(chunks, 'document');
      chunks.forEach((text, i) => items.push({ source, text, vector: vectors[i] }));
    },
    async search(query, limit = 4) {
      if (!items.length) return [];
      const [vector] = await embedder.embed([query], 'query');
      return items
        .map(({ source, text, vector: v }) => ({ source, text, score: cosine(vector, v) }))
        .filter((item) => item.score >= embedder.minScore)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
  };
}
