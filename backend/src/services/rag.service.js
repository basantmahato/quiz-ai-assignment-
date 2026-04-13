/**
 * rag.service.js — Embedding-free text retrieval
 *
 * Since users type their own study notes (short text), we skip vector
 * embeddings entirely. Chunks are stored as plain text and retrieved via
 * simple keyword scoring. This removes the dependency on any embedding model.
 */

/**
 * "Embeds" chunks — stores them as plain text; no API call made.
 *
 * @param {string[]} chunks
 * @returns {Promise<{ text: string, embedding: number[] }[]>}
 */
async function embedChunks(chunks) {
  return chunks.map((text) => ({ text, embedding: [] }));
}

/**
 * Returns the topK most relevant chunks for a query using simple
 * term-frequency scoring (no vector arithmetic required).
 *
 * @param {string} query
 * @param {{ text: string, embedding: number[] }[]} storedEmbeddings
 * @param {number} topK
 * @returns {Promise<string[]>}
 */
async function getRelevantChunks(query, storedEmbeddings, topK) {
  if (!storedEmbeddings.length) return [];

  const queryTerms = tokenise(query);

  const ranked = storedEmbeddings
    .map((c) => ({ text: c.text, score: tfScore(c.text, queryTerms) }))
    .sort((a, b) => b.score - a.score);

  return ranked.slice(0, topK).map((r) => r.text);
}

// ── helpers ──────────────────────────────────────────────────────────────────

function tokenise(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function tfScore(text, queryTerms) {
  if (!queryTerms.length) return 0;
  const docTerms = tokenise(text);
  const freq = new Map();
  for (const t of docTerms) freq.set(t, (freq.get(t) ?? 0) + 1);
  let score = 0;
  for (const t of queryTerms) score += freq.get(t) ?? 0;
  return score / docTerms.length; // normalise by document length
}

module.exports = { embedChunks, getRelevantChunks };
