function cleanText(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const MIN_WORDS = 300;
const MAX_WORDS = 500;
const TARGET_WORDS = 400;

/**
 * Split text into chunks of roughly TARGET_WORDS words, bounded by MIN_WORDS / MAX_WORDS when possible.
 */
function chunkText(text) {
  const cleaned = cleanText(text);
  if (!cleaned) return [];

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const chunks = [];
  let i = 0;

  while (i < words.length) {
    const remaining = words.length - i;

    if (remaining <= MAX_WORDS) {
      chunks.push(words.slice(i).join(" "));
      break;
    }

    let end = i + TARGET_WORDS;
    if (end - i < MIN_WORDS) {
      end = i + MIN_WORDS;
    }
    if (end > words.length) {
      end = words.length;
    }
    if (end - i > MAX_WORDS) {
      end = i + MAX_WORDS;
    }

    chunks.push(words.slice(i, end).join(" "));
    i = end;
  }

  return chunks;
}

module.exports = { cleanText, chunkText, MIN_WORDS, MAX_WORDS, TARGET_WORDS };
