const crypto = require("crypto");
const pdfParse = require("pdf-parse");
const ContentIndex = require("../models/contentIndex.model");
const { cleanText, chunkText } = require("../utils/text.util");
const { embedChunks } = require("./rag.service");

async function extractTextFromBuffer(buffer, ext) {
  const lower = ext.toLowerCase();
  if (lower === ".txt") {
    return buffer.toString("utf8");
  }
  if (lower === ".pdf") {
    const res = await pdfParse(buffer);
    return res.text || "";
  }
  return "";
}

async function processUpload({ buffer, ext }, env) {
  const raw = await extractTextFromBuffer(buffer, ext);
  const cleaned = cleanText(raw);
  if (!cleaned) {
    const err = new Error("File is empty or could not be read");
    err.statusCode = 400;
    throw err;
  }

  const chunks = chunkText(cleaned);
  if (!chunks.length) {
    const err = new Error("No text chunks produced from file");
    err.statusCode = 400;
    throw err;
  }

  const embedded = await embedChunks(chunks);
  const contentId = crypto.randomUUID();
  await ContentIndex.create({ contentId, chunks: embedded });

  return {
    contentId,
    chunkCount: embedded.length,
    preview: embedded[0]?.text?.slice(0, 280) ?? "",
  };
}

module.exports = { processUpload };
